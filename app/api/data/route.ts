import { auth } from "../../../lib/auth";
import { db } from "../../../lib/db";
import { sample } from "../../../lib/sample";
import { z } from "zod";
const fail = (message: string, status = 400) =>
  Response.json({ message }, { status });
const ok = () => Response.json({ ok: true });
const session = async (r: Request) =>
  (await auth.api.getSession({ headers: r.headers }))?.user;
export async function GET(r: Request) {
  const user = await session(r);
  const scope = user?.demo ? user.id : null;
  return Response.json({
    user,
    products: await db.product.findMany({
      where: { scope },
      orderBy: { name: "asc" },
    }),
    items: user ? await db.item.findMany({ where: { userId: user.id } }) : [],
    orders: user
      ? await db.order.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
        })
      : [],
  });
}
export async function POST(r: Request) {
  if (r.headers.get("origin") !== process.env.BETTER_AUTH_URL)
    return fail("Invalid origin", 403);
  const user = await session(r);
  if (!user) return fail("Please sign in", 401);
  const body = await r.json().catch(() => null);
  if (user.demo && body?.action === "reset") {
    await sample(user.id);
    return ok();
  }
  const userId = user.id,
    scope = user.demo ? userId : null;
  const id = z.string().min(1);
  const result = z
    .discriminatedUnion("action", [
      z.object({
        action: z.literal("save"),
        id: id.optional(),
        name: z.string().trim().min(1).max(65),
        cents: z.int().min(1).max(1000000),
        kind: z.enum(["Book", "Cup", "Light"]),
      }),
      z.object({ action: z.literal("delete"), id }),
      z.object({
        action: z.literal("cart"),
        id,
        quantity: z.int().min(0).max(20),
      }),
      z.object({ action: z.literal("checkout") }),
    ])
    .safeParse(body);
  if (!result.success)
    return fail("Check product details and quantity (0–20).");
  const b = result.data;
  if (b.action === "checkout") {
    return db.$transaction(
      async (tx) => {
        const items = await tx.item.findMany({
          where: { userId, product: { scope } },
          include: { product: true },
        });
        if (!items.length) return fail("Cart is empty");
        const lines = items.map((i) => ({
          name: i.product.name,
          cents: i.product.cents,
          quantity: i.quantity,
        }));
        const total = lines.reduce((v, i) => v + i.cents * i.quantity, 0);
        if (total > 2147483647) return fail("Order too large");
        await tx.item.deleteMany({ where: { userId } });
        await tx.order.create({ data: { userId, total, lines } });
        return ok();
      },
      { isolationLevel: "Serializable" },
    );
  }
  if (b.action === "cart") {
    const productId = b.id,
      quantity = b.quantity;
    if (!(await db.product.findFirst({ where: { id: productId, scope } })))
      return fail("Unavailable", 404);
    if (quantity)
      await db.item.upsert({
        where: { userId_productId: { userId, productId } },
        create: { userId, productId, quantity },
        update: { quantity },
      });
    else await db.item.deleteMany({ where: { userId, productId } });
    return ok();
  }
  if (!user.admin && !user.demo) return fail("Admin only", 403);
  const where = { id: b.id, scope };
  if (b.action === "delete")
    return (await db.product.deleteMany({ where })).count
      ? ok()
      : fail("Unavailable", 404);
  const { name, cents, kind } = b;
  if (!b.id) await db.product.create({ data: { name, cents, kind, scope } });
  else if (
    !(await db.product.updateMany({ where, data: { name, cents, kind } })).count
  )
    return fail("Unavailable", 404);
  return ok();
}
