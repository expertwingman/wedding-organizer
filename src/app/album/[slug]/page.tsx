"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Album = { id: string; slug: string; is_active: boolean };

export default function PublicAlbumPage() {
  const [slug, setSlug] = useState("");
  const [album, setAlbum] = useState<Album | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const currentSlug = window.location.pathname.split("/").filter(Boolean).pop() || "";
    setSlug(decodeURIComponent(currentSlug));
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      const { data, error } = await supabase
        .from("albums")
        .select("id, slug, is_active")
        .eq("slug", slug)
        .eq("is_active", true)
        .maybeSingle();

      if (!active) return;
      if (error) console.error(error);
      setAlbum(data as Album | null);
      setLoading(false);
    }

    if (slug) load();
    return () => { active = false; };
  }, [slug]);

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center",
      padding: 24, background: "#f7f4ee", color: "#40372d" }}>
      <section style={{ width: "100%", maxWidth: 560, padding: "48px 28px",
        border: "1px solid #e8decd", borderRadius: 16, background: "#fff",
        textAlign: "center" }}>
        <div style={{ color: "#a18455", fontSize: 11, fontWeight: 700,
          letterSpacing: 3 }}>WEDDING ALBUM</div>
        {loading ? <p>Memuat album...</p> : album ? (
          <>
            <h1 style={{ margin: "22px 0 12px", fontFamily: "Georgia,serif",
              fontSize: 34, fontWeight: 400 }}>Wedding Memories</h1>
            <p style={{ color: "#82796d", lineHeight: 1.8 }}>
              Selamat datang di album kenangan pernikahan.
              Galeri foto dan video akan tersedia di sini.
            </p>
            <p style={{ color: "#8b8174", fontSize: 12 }}>{album.slug}</p>
          </>
        ) : (
          <>
            <h1>Album tidak tersedia</h1>
            <p>Album tidak ditemukan atau sedang dinonaktifkan.</p>
          </>
        )}
      </section>
    </main>
  );
}
