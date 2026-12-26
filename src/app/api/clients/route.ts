import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { clientSchema } from "@/lib/validation";

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();

    const clients = await prisma.client.findMany({
      where: { userId: user.id },
      include: {
        invoices: {
          select: { total: true },
        },
        _count: {
          select: { invoices: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const filtered = q
      ? clients.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.company.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q) ||
            c.taxId.toLowerCase().includes(q)
        )
      : clients;

    return NextResponse.json({
      clients: filtered.map((c) => ({
        id: c.id,
        name: c.name,
        company: c.company,
        email: c.email,
        phone: c.phone,
        billingAddress: c.billingAddress,
        taxId: c.taxId,
        stateCode: c.stateCode,
        notes: c.notes,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        _count: c._count,
        totalBilled:
          Math.round(
            c.invoices.reduce((sum, inv) => sum + inv.total, 0) * 100
          ) / 100,
      })),
    });
  } catch (err) {
    console.error("GET /api/clients error:", err);
    return NextResponse.json(
      { error: "Failed to fetch clients" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = await req.json();
    const parsed = clientSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid client data" },
        { status: 400 }
      );
    }

    const client = await prisma.client.create({
      data: {
        userId: user.id,
        ...parsed.data,
      },
    });

    return NextResponse.json(
      {
        client: {
          ...client,
          createdAt: client.createdAt.toISOString(),
          updatedAt: client.updatedAt.toISOString(),
          _count: { invoices: 0 },
          totalBilled: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/clients error:", err);
    return NextResponse.json(
      { error: "Failed to create client" },
      { status: 500 }
    );
  }
}
