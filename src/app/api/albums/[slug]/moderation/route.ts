import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SECRET_KEY!;
const bucket = "wedding-media";

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function authorize(request: NextRequest, slug: string) {
  if (!url || !key || !key.startsWith("sb_secret_")) {
    throw new Error("Konfigurasi server belum lengkap.");
  }

  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new Error("Login diperlukan.");

  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) throw new Error("Sesi login tidak valid.");

  const { data: album, error: albumError } = await admin
    .from("albums")
    .select("id,wedding_id,slug")
    .eq("slug", slug)
    .maybeSingle();

  if (albumError || !album) throw new Error("Album tidak ditemukan.");

  const { data: wedding, error: weddingError } = await admin
    .from("weddings")
    .select("owner_id")
    .eq("id", album.wedding_id)
    .maybeSingle();

  if (weddingError || !wedding || wedding.owner_id !== auth.user.id) {
    throw new Error("Anda tidak memiliki akses ke album ini.");
  }

  return album;
}

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Permintaan gagal.";
  const status = message.includes("Login") || message.includes("Sesi login") ? 401
    : message.includes("tidak memiliki akses") ? 403
    : message.includes("tidak ditemukan") ? 404 : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const album = await authorize(request, slug);

    const { data, error } = await admin
      .from("album_media")
      .select("id,album_id,uploader_name,caption,media_type,storage_path,created_at,status")
      .eq("album_id", album.id)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) throw error;

    const media = await Promise.all((data || []).map(async (item) => {
      const { data: signed } = await admin.storage
        .from(bucket)
        .createSignedUrl(item.storage_path, 3600);

      return { ...item, url: signed?.signedUrl || "" };
    }));

    return NextResponse.json({ media: media.filter((item) => item.url) });
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const album = await authorize(request, slug);
    const body = await request.json();
    const mediaId = String(body.media_id || "");
    const action = String(body.action || "");

    const statuses: Record<string, string> = {
      approve: "visible",
      hide: "hidden",
      reject: "rejected",
    };

    if (!mediaId || !statuses[action]) {
      return NextResponse.json({ error: "Tindakan tidak valid." }, { status: 400 });
    }

    const { data, error } = await admin
      .from("album_media")
      .update({ status: statuses[action] })
      .eq("id", mediaId)
      .eq("album_id", album.id)
      .select("id")
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Media tidak ditemukan." }, { status: 404 });

    return NextResponse.json({ success: true, message: "Status media berhasil diperbarui." });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const album = await authorize(request, slug);
    const body = await request.json();
    const mediaId = String(body.media_id || "");

    if (!mediaId) {
      return NextResponse.json({ error: "ID media tidak valid." }, { status: 400 });
    }

    const { data: item, error: readError } = await admin
      .from("album_media")
      .select("id,storage_path")
      .eq("id", mediaId)
      .eq("album_id", album.id)
      .maybeSingle();

    if (readError) throw readError;
    if (!item) return NextResponse.json({ error: "Media tidak ditemukan." }, { status: 404 });

    const { error: storageError } = await admin.storage
      .from(bucket)
      .remove([item.storage_path]);

    if (storageError) throw storageError;

    const { error: deleteError } = await admin
      .from("album_media")
      .delete()
      .eq("id", mediaId)
      .eq("album_id", album.id);

    if (deleteError) throw deleteError;

    return NextResponse.json({ success: true, message: "Media berhasil dihapus." });
  } catch (error) {
    return fail(error);
  }
}
