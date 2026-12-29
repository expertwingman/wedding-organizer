import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";

export const instant = false;

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function PublicInvitationPage({ params }: Props) {
  const { slug } = await params;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    notFound();
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data, error } = await supabase
    .from("invitations")
    .select("slug, template, content, is_published")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const content = (data.content ?? {}) as Record<string, unknown>;
  const get = (key: string, fallback = ""): string => {
    const value = content[key];
    return typeof value === "string" && value.trim()
      ? value
      : fallback;
  };

  const legacyNames = get("couple_names").split("&");
  const groom = get("groom_name", legacyNames[0]?.trim() || "Mempelai Pria");
  const bride = get("bride_name", legacyNames[1]?.trim() || "Mempelai Wanita");
  const venue = get("venue_name", get("venue", "Lokasi acara akan diinformasikan"));
  const greeting = get(
    "greeting",
    "Dengan penuh kebahagiaan, kami mengundang Anda untuk hadir di hari istimewa kami."
  );
  const template = data.template || "minimalist";

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "32px 16px 60px",
        background: template === "traditional"
          ? "linear-gradient(145deg,#f5ead8,#fffaf1)"
          : template === "floral"
            ? "linear-gradient(145deg,#f8eee9,#fffaf8)"
            : "linear-gradient(145deg,#f3eee5,#fffdf9)",
        color: "#51483d",
        fontFamily: "Georgia,serif",
      }}
    >
      <article
        style={{
          maxWidth: 720,
          margin: "0 auto",
          padding: "clamp(28px,7vw,70px) clamp(18px,6vw,60px)",
          background: "#fffefa",
          border: "1px solid #e8decd",
          textAlign: "center",
          boxShadow: "0 18px 60px rgba(75,57,35,.08)",
        }}
      >
        <p style={{ color: "#a48653", letterSpacing: 4, fontSize: 11 }}>
          THE WEDDING OF
        </p>

        <div style={{ margin: "30px auto", width: 55, height: 1, background: "#c5a875" }} />

        {get("main_photo_url") && (
          <img
            src={get("main_photo_url")}
            alt={`Foto ${groom} dan ${bride}`}
            style={{
              display: "block",
              width: "100%",
              maxHeight: 430,
              objectFit: "cover",
              margin: "0 auto 32px",
            }}
          />
        )}

        <h1
          style={{
            fontSize: "clamp(35px,8vw,62px)",
            fontWeight: 400,
            lineHeight: 1.2,
            margin: "20px 0",
            color: "#756044",
          }}
        >
          {groom}
          <span style={{ display: "block", color: "#b99a64", fontStyle: "italic", fontSize: 30, margin: "8px 0" }}>
            &
          </span>
          {bride}
        </h1>

        <p style={{ maxWidth: 480, margin: "28px auto", lineHeight: 1.9, color: "#786f63" }}>
          {greeting}
        </p>

        {(get("groom_parents") || get("bride_parents")) && (
          <section style={{ margin: "30px 0", lineHeight: 1.9, fontSize: 14 }}>
            {get("groom_parents") && <p>{get("groom_parents")}</p>}
            {get("bride_parents") && <p>{get("bride_parents")}</p>}
          </section>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
            gap: 14,
            margin: "38px 0",
          }}
        >
          <section style={{ padding: 22, border: "1px solid #e8decd" }}>
            <h2 style={{ color: "#a48653", fontSize: 13, fontWeight: 400 }}>AKAD NIKAH</h2>
            <p style={{ marginTop: 12, lineHeight: 1.8 }}>
              {get("akad_date", "Tanggal menyusul")}
              <br />
              {get("akad_time", "")}
            </p>
          </section>
          <section style={{ padding: 22, border: "1px solid #e8decd" }}>
            <h2 style={{ color: "#a48653", fontSize: 13, fontWeight: 400 }}>RESEPSI</h2>
            <p style={{ marginTop: 12, lineHeight: 1.8 }}>
              {get("reception_date", "Tanggal menyusul")}
              <br />
              {get("reception_time", "")}
            </p>
          </section>
        </div>

        <section style={{ padding: "28px 12px", borderTop: "1px solid #e8decd", borderBottom: "1px solid #e8decd" }}>
          <h2 style={{ fontSize: 24, fontWeight: 400, color: "#756044" }}>{venue}</h2>
          {get("venue_address") && (
            <p style={{ marginTop: 12, lineHeight: 1.8, fontSize: 14 }}>
              {get("venue_address")}
            </p>
          )}
          {get("maps_url") && (
            <a
              href={get("maps_url")}
              target="_blank"
              rel="noreferrer"
              style={{ display: "inline-block", marginTop: 18, color: "#94733d", fontSize: 13 }}
            >
              Lihat Lokasi di Google Maps
            </a>
          )}
        </section>

        {get("story") && (
          <section style={{ maxWidth: 520, margin: "35px auto", lineHeight: 1.9, whiteSpace: "pre-wrap" }}>
            {get("story")}
          </section>
        )}

        <p style={{ marginTop: 45, color: "#94733d", fontStyle: "italic", lineHeight: 1.8 }}>
          Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Anda berkenan hadir.
        </p>
        <p style={{ marginTop: 25, fontSize: 12, color: "#a49a8c" }}>
          Terima kasih atas doa dan restu Anda.
        </p>
      </article>
    </main>
  );
}
