import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { appSettingsSchema, businessProfileSchema } from "@/lib/validation";

export async function GET() {
  try {
    const user = await getSessionUser();
    const [businessProfile, appSettings] = await Promise.all([
      prisma.businessProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, name: `${user.name}'s Business`, email: user.email },
      }),
      prisma.appSettings.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id },
      }),
    ]);

    return NextResponse.json({ businessProfile, appSettings });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json(
      { error: "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getSessionUser();
    const body = await req.json();

    let updatedProfile = null;
    let updatedSettings = null;

    if (body.businessProfile) {
      const parsedProfile = businessProfileSchema.safeParse(body.businessProfile);
      if (!parsedProfile.success) {
        return NextResponse.json(
          {
            error:
              parsedProfile.error.issues[0]?.message ??
              "Invalid business profile",
          },
          { status: 400 }
        );
      }
      updatedProfile = await prisma.businessProfile.upsert({
        where: { userId: user.id },
        update: parsedProfile.data,
        create: { userId: user.id, ...parsedProfile.data },
      });
    }

    if (body.appSettings) {
      const parsedSettings = appSettingsSchema.safeParse(body.appSettings);
      if (!parsedSettings.success) {
        return NextResponse.json(
          {
            error:
              parsedSettings.error.issues[0]?.message ?? "Invalid app settings",
          },
          { status: 400 }
        );
      }
      updatedSettings = await prisma.appSettings.upsert({
        where: { userId: user.id },
        update: parsedSettings.data,
        create: { userId: user.id, ...parsedSettings.data },
      });
    }

    return NextResponse.json({
      businessProfile: updatedProfile,
      appSettings: updatedSettings,
    });
  } catch (err) {
    console.error("PUT /api/settings error:", err);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }
}
