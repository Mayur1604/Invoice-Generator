import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authRegisterSchema } from "@/lib/validation";
import {
  getSessionCookieOptions,
  hashPassword,
  signSessionToken,
} from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = authRegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration data" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const user = await prisma.user.create({
      data: {
        email,
        name: parsed.data.name,
        passwordHash,
        businessProfile: {
          create: {
            name: `${parsed.data.name}'s Business`,
            email,
          },
        },
        appSettings: {
          create: {
            theme: "light",
            defaultTemplate: "modern",
            defaultAccentColor: "#2563EB",
            pageSize: "A4",
          },
        },
      },
    });

    const token = signSessionToken(user.id);
    const res = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          isDemo: false,
        },
      },
      { status: 201 }
    );
    res.cookies.set({ ...getSessionCookieOptions(), value: token });
    return res;
  } catch (err) {
    console.error("POST /api/auth/register error:", err);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
