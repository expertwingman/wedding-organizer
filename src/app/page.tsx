"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import * as QRCode from "qrcode";

type Project = {
  id: string;
  couple: string;
  event: string;
  date: string;
  venue: string;
  status: "Aktif" | "Persiapan" | "Selesai";
  initials: string;
};

type Invitation = {
  id: string;
  wedding_id: string;
  slug: string;
  template: "minimalist" | "floral" | "traditional";
  is_published: boolean;
  content: InvitationContent;
};

type ModerationMedia = {
  id: string;
  album_id: string;
  uploader_name: string | null;
  caption: string | null;
  media_type: string;
  created_at: string;
  status: string;
  url: string;
};

type WeddingAlbum = {
  id: string;
  wedding_id: string;
  slug: string;
  is_active: boolean;
  archived_at: string | null;
};

type InvitationContent = {
  groom_name: string;
  bride_name: string;
  groom_parents: string;
  bride_parents: string;
  main_photo_url: string;
  akad_date: string;
  akad_time: string;
  reception_date: string;
  reception_time: string;
  venue_name: string;
  venue_address: string;
  maps_url: string;
  greeting: string;
  story: string;
};

function mapWedding(row: {
  id: string;
  couple_names: string;
  event_name: string;
  event_date: string;
  venue_name: string;
  status: string;
}): Project {
  return {
    id: row.id,
    couple: row.couple_names,
    event: row.event_name,
    date: new Date(row.event_date + "T00:00:00").toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }),
    venue: row.venue_name,
    status:
      row.status === "active"
        ? "Aktif"
        : row.status === "completed" || row.status === "archived"
          ? "Selesai"
          : "Persiapan",
    initials: row.couple_names
      .split("&")
      .map((part) => part.trim()[0] || "")
      .join("")
      .slice(0, 2)
      .toUpperCase(),
  };
}

const navigation = [
  { label: "Dashboard", icon: "◫", section: "MAIN" },
  { label: "Proyek Wedding", icon: "♧", section: "MAIN" },
  { label: "Undangan Digital", icon: "▤", section: "MAIN" },
  { label: "QR Wedding Album", icon: "▦", section: "MAIN" },
  { label: "Media & Galeri", icon: "▧", section: "MANAGEMENT" },
  { label: "Pengaturan", icon: "⚙", section: "MANAGEMENT" },
];


export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error(error.message);
      setSession(data.session);
      setChecking(false);
    });

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, newSession) => {
        if (!active) return;
        setSession(newSession);
        setChecking(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();
    if (error) alert("Gagal keluar: " + error.message);
  }

  if (checking) {
    return (
      <div className="auth-loading">
        <div className="auth-loading-mark">W.</div>
        <p>Memeriksa sesi akun EO...</p>
      </div>
    );
  }

  if (!session) return <LoginScreen />;

  return (
    <DashboardContent
      userEmail={session.user.email ?? "Akun EO"}
      onLogout={handleLogout}
    />
  );
}

function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMessage("Email atau password salah. Silakan periksa kembali.");
      setLoading(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-mark">W.</div>
          <div>
            <div className="auth-brand-name">WEDDING</div>
            <div className="auth-brand-subtitle">ORGANIZER STUDIO</div>
          </div>
        </div>

        <div className="auth-heading">
          <span className="auth-eyebrow">PRIVATE WORKSPACE</span>
          <h1>Selamat datang kembali.</h1>
          <p>Masuk untuk mengelola proyek wedding Anda.</p>
        </div>

        <form className="auth-form" onSubmit={handleLogin}>
          <label htmlFor="eo-email">Email</label>
          <input
            id="eo-email"
            type="email"
            autoComplete="username"
            placeholder="Masukkan email akun EO"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label htmlFor="eo-password">Password</label>
          <input
            id="eo-password"
            type="password"
            autoComplete="current-password"
            placeholder="Masukkan password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {errorMessage && (
            <div className="auth-error" role="alert">{errorMessage}</div>
          )}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? "Memproses..." : "Masuk ke Workspace"}
            {!loading && <span>→</span>}
          </button>
        </form>

        <div className="auth-footer">
          Workspace privat · Akses khusus administrator EO
        </div>
      </section>
    </main>
  );
}

function DashboardContent({ userEmail, onLogout }: { userEmail: string; onLogout: () => void }) {
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    );
  }, []);

  const [activePage, setActivePage] = useState("Dashboard");
  const [projects, setProjects] = useState<Project[]>([]);
  const [savingProject, setSavingProject] = useState(false);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [albums, setAlbums] = useState<WeddingAlbum[]>([]);
  const [selectedAlbumWeddingId, setSelectedAlbumWeddingId] = useState("");
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const [savingAlbum, setSavingAlbum] = useState(false);
  const [updatingAlbumId, setUpdatingAlbumId] = useState("");
  const [albumQr, setAlbumQr] = useState("");
  const [moderationItems, setModerationItems] = useState<ModerationMedia[]>([]);
  const [moderationLoading, setModerationLoading] = useState(false);
  const [moderationFilter, setModerationFilter] = useState("pending");
  const [moderationBusyId, setModerationBusyId] = useState("");

  const [selectedWeddingId, setSelectedWeddingId] = useState("");
  const [selectedTemplate, setSelectedTemplate] =
    useState<Invitation["template"]>("minimalist");
  const [savingInvitation, setSavingInvitation] = useState(false);
  const [editingInvitationId, setEditingInvitationId] = useState("");
  const [previewInvitation, setPreviewInvitation] = useState<Invitation | null>(null);
  const [savingEditor, setSavingEditor] = useState(false);
  const [publishingInvitationId, setPublishingInvitationId] = useState("");
  const [editorContent, setEditorContent] = useState<InvitationContent>({
    groom_name: "",
    bride_name: "",
    groom_parents: "",
    bride_parents: "",
    main_photo_url: "",
    akad_date: "",
    akad_time: "",
    reception_date: "",
    reception_time: "",
    venue_name: "",
    venue_address: "",
    maps_url: "",
    greeting: "",
    story: "",
  });
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notification, setNotification] = useState("");

  const [form, setForm] = useState({
    couple: "",
    event: "Wedding Celebration",
    date: "",
    venue: "",
  });

  const filteredProjects = useMemo(() => {
    return projects.filter((project) =>
      `${project.couple} ${project.event} ${project.venue}`
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [projects, search]);

  const activeCount = projects.filter((p) => p.status === "Aktif").length;
  const preparationCount = projects.filter(
    (p) => p.status === "Persiapan"
  ).length;
  const completedCount = projects.filter(
    (p) => p.status === "Selesai"
  ).length;

  function showMessage(message: string) {
    setNotification(message);
    window.setTimeout(() => setNotification(""), 3000);
  }

  useEffect(() => {
    let isMounted = true;

    async function loadProjects() {
      const { data: userResult, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userResult.user) {
        if (isMounted) {
          showMessage("Sesi login tidak ditemukan. Silakan login kembali.");
        }
        return;
      }

      const { data, error } = await supabase
        .from("weddings")
        .select("id, couple_names, event_name, event_date, venue_name, status")
        .eq("owner_id", userResult.user.id)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Gagal memuat proyek wedding:", error);
        if (isMounted) {
          showMessage("Gagal mengambil data proyek dari database.");
        }
        return;
      }

      if (isMounted) {
        setProjects((data || []).map((row) => mapWedding(row)));
      }
    }

    loadProjects();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInvitations() {
      const { data, error } = await supabase
        .from("invitations")
        .select("id, wedding_id, slug, template, is_published, content")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Gagal memuat undangan:", error);
        if (active) showMessage("Gagal memuat daftar undangan.");
        return;
      }

      if (active) {
        setInvitations((data || []).map((row) => ({
          ...row,
          template: row.template as Invitation["template"],
        })));
      }
    }

    loadInvitations();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadAlbums() {
      const { data, error } = await supabase
        .from("albums")
        .select("id, wedding_id, slug, is_active, archived_at")
        .order("created_at", { ascending: false });

      if (error) {
        console.error(error);
        if (active) showMessage("Gagal memuat album.");
        return;
      }

      if (active) {
        const loaded = (data || []) as WeddingAlbum[];
        setAlbums(loaded);
        if (loaded.length) setSelectedAlbumId((current) => current || loaded[0].id);
      }
    }

    loadAlbums();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const album = albums.find((item) => item.id === selectedAlbumId);
    setAlbumQr("");

    if (!album) return;

    QRCode.toDataURL(
      `${window.location.origin}/album/${album.slug}`,
      { width: 420, margin: 2, errorCorrectionLevel: "H" }
    ).then((url) => {
      if (active) setAlbumQr(url);
    }).catch((error) => {
      console.error(error);
      if (active) showMessage("Gagal membuat QR Code.");
    });

    return () => { active = false; };
  }, [albums, selectedAlbumId]);


  async function loadModeration() {
    const album = albums.find((item) => item.id === selectedAlbumId);
    if (!album) {
      setModerationItems([]);
      return;
    }

    setModerationLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        showMessage("Sesi login berakhir. Silakan login kembali.");
        return;
      }

      const response = await fetch(
        `/api/albums/${encodeURIComponent(album.slug)}/moderation`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Gagal memuat media.");
      }

      setModerationItems(result.media || []);
    } catch (error) {
      console.error(error);
      showMessage(error instanceof Error ? error.message : "Gagal memuat media.");
    } finally {
      setModerationLoading(false);
    }
  }

  async function moderateMedia(mediaId: string, action: "approve" | "hide" | "reject" | "delete") {
    const album = albums.find((item) => item.id === selectedAlbumId);
    if (!album) return;

    if (action === "delete" && !window.confirm("Hapus foto ini secara permanen?")) {
      return;
    }

    setModerationBusyId(mediaId);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sesi login berakhir. Silakan login kembali.");

      const response = await fetch(
        `/api/albums/${encodeURIComponent(album.slug)}/moderation`,
        {
          method: action === "delete" ? "DELETE" : "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ media_id: mediaId, action }),
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tindakan gagal.");

      showMessage(result.message || "Status media berhasil diperbarui.");
      await loadModeration();
    } catch (error) {
      console.error(error);
      showMessage(error instanceof Error ? error.message : "Tindakan gagal.");
    } finally {
      setModerationBusyId("");
    }
  }

  async function createAlbum() {
    if (!selectedAlbumWeddingId) {
      showMessage("Pilih proyek wedding terlebih dahulu.");
      return;
    }

    const project = projects.find((item) => item.id === selectedAlbumWeddingId);
    if (!project) return;

    if (albums.some((item) => item.wedding_id === selectedAlbumWeddingId)) {
      showMessage("Proyek ini sudah memiliki album.");
      return;
    }

    setSavingAlbum(true);

    try {
      const base = project.couple.toLowerCase()
        .normalize("NFD")
        .replace(/[\\u0300-\\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const slug = (base || "wedding-album") + "-" + Date.now().toString(36);

      const { data, error } = await supabase
        .from("albums")
        .insert({
          wedding_id: selectedAlbumWeddingId,
          slug,
          is_active: true,
        })
        .select("id, wedding_id, slug, is_active, archived_at")
        .single();

      if (error) {
        console.error(error);
        showMessage(error.code === "23505"
          ? "Proyek ini sudah memiliki album."
          : "Gagal menyimpan album. Periksa izin database.");
        return;
      }

      const album = data as WeddingAlbum;
      setAlbums((current) => [album, ...current]);
      setSelectedAlbumId(album.id);
      setSelectedAlbumWeddingId("");
      showMessage("Album berhasil dibuat.");
    } catch (error) {
      console.error(error);
      showMessage("Terjadi kesalahan saat membuat album.");
    } finally {
      setSavingAlbum(false);
    }
  }

  async function toggleAlbumStatus(album: WeddingAlbum) {
    setUpdatingAlbumId(album.id);

    try {
      const { data, error } = await supabase
        .from("albums")
        .update({ is_active: !album.is_active })
        .eq("id", album.id)
        .select("id, wedding_id, slug, is_active, archived_at")
        .single();

      if (error) {
        console.error(error);
        showMessage("Gagal mengubah status album.");
        return;
      }

      setAlbums((current) => current.map((item) =>
        item.id === album.id ? data as WeddingAlbum : item
      ));

      showMessage(data.is_active ? "Album diaktifkan." : "Album dinonaktifkan.");
    } finally {
      setUpdatingAlbumId("");
    }
  }

  async function createProject(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.couple.trim() || !form.date || !form.venue.trim()) {
      return;
    }

    setSavingProject(true);

    try {
      const { data: userResult, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userResult.user) {
        showMessage("Sesi login tidak ditemukan. Silakan login kembali.");
        return;
      }

      const { data, error } = await supabase
        .from("weddings")
        .insert({
          owner_id: userResult.user.id,
          couple_names: form.couple.trim(),
          event_name: form.event,
          event_date: form.date,
          venue_name: form.venue.trim(),
          status: "preparation",
        })
        .select("id, couple_names, event_name, event_date, venue_name, status")
        .single();

      if (error) {
        console.error("Gagal menyimpan proyek wedding:", error);
        showMessage("Gagal menyimpan proyek. Periksa koneksi dan kebijakan database.");
        return;
      }

      setProjects((current) => [mapWedding(data), ...current]);
      setForm({
        couple: "",
        event: "Wedding Celebration",
        date: "",
        venue: "",
      });
      setShowModal(false);
      setActivePage("Proyek Wedding");
      showMessage("Proyek wedding berhasil disimpan ke database.");
    } catch (error) {
      console.error("Kesalahan saat menyimpan proyek:", error);
      showMessage("Terjadi kesalahan saat menyimpan proyek.");
    } finally {
      setSavingProject(false);
    }
  }

  async function createInvitation() {
    if (!selectedWeddingId) {
      showMessage("Pilih proyek wedding terlebih dahulu.");
      return;
    }

    const project = projects.find(
      (item) => item.id === selectedWeddingId
    );

    if (!project) {
      showMessage("Proyek wedding tidak ditemukan.");
      return;
    }

    if (invitations.some(
      (item) => item.wedding_id === selectedWeddingId
    )) {
      showMessage("Proyek ini sudah memiliki undangan.");
      return;
    }

    setSavingInvitation(true);

    try {
      const slugBase = project.couple
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\\u0300-\\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");

      const slug =
        (slugBase || "undangan") + "-" + Date.now().toString(36);

      const { data, error } = await supabase
        .from("invitations")
        .insert({
          wedding_id: selectedWeddingId,
          slug,
          template: selectedTemplate,
          content: {
            couple_names: project.couple,
            event_name: project.event,
            event_date: project.date,
            venue_name: project.venue,
            greeting: "Dengan penuh kebahagiaan, kami mengundang Anda.",
          },
          is_published: false,
        })
        .select("id, wedding_id, slug, template, is_published, content")
        .single();

      if (error) {
        console.error("Gagal membuat undangan:", error);
        showMessage(
          error.code === "23505"
            ? "Proyek ini sudah memiliki undangan."
            : "Gagal menyimpan undangan ke database."
        );
        return;
      }

      setInvitations((current) => [
        {
          ...data,
          template: data.template as Invitation["template"],
        },
        ...current,
      ]);

      showMessage("Undangan berhasil dibuat sebagai Draft.");
    } catch (error) {
      console.error(error);
      showMessage("Terjadi kesalahan saat membuat undangan.");
    } finally {
      setSavingInvitation(false);
    }
  }

  function openInvitationEditor(invitation: Invitation) {
    const content = invitation.content || {};

    setEditorContent({
      groom_name: content.groom_name || "",
      bride_name: content.bride_name || "",
      groom_parents: content.groom_parents || "",
      bride_parents: content.bride_parents || "",
      main_photo_url: content.main_photo_url || "",
      akad_date: content.akad_date || "",
      akad_time: content.akad_time || "",
      reception_date: content.reception_date || "",
      reception_time: content.reception_time || "",
      venue_name: content.venue_name || "",
      venue_address: content.venue_address || "",
      maps_url: content.maps_url || "",
      greeting: content.greeting || "Dengan penuh kebahagiaan, kami mengundang Anda.",
      story: content.story || "",
    });

    setEditingInvitationId(invitation.id);
  }

  async function saveInvitationEditor() {
    if (!editingInvitationId) return;

    setSavingEditor(true);

    try {
      const { data, error } = await supabase
        .from("invitations")
        .update({ content: editorContent })
        .eq("id", editingInvitationId)
        .select("id, wedding_id, slug, template, is_published, content")
        .single();

      if (error) {
        console.error("Gagal menyimpan isi undangan:", error);
        showMessage("Gagal menyimpan perubahan undangan.");
        return;
      }

      setInvitations((current) =>
        current.map((item) =>
          item.id === editingInvitationId
            ? {
                ...data,
                template: data.template as Invitation["template"],
                content: data.content as InvitationContent,
              }
            : item
        )
      );

      showMessage("Isi undangan berhasil disimpan.");
    } catch (error) {
      console.error(error);
      showMessage("Terjadi kesalahan saat menyimpan undangan.");
    } finally {
      setSavingEditor(false);
    }
  }

  async function toggleInvitationPublication(invitation: Invitation) {
    setPublishingInvitationId(invitation.id);

    try {
      const nextStatus = !invitation.is_published;

      const { data, error } = await supabase
        .from("invitations")
        .update({ is_published: nextStatus })
        .eq("id", invitation.id)
        .select("id, wedding_id, slug, template, is_published, content")
        .single();

      if (error) {
        console.error("Gagal mengubah publikasi undangan:", error);
        showMessage("Gagal mengubah status publikasi. Periksa koneksi dan izin Supabase.");
        return;
      }

      setInvitations((current) =>
        current.map((item) =>
          item.id === invitation.id
            ? {
                ...data,
                template: data.template as Invitation["template"],
                content: data.content as InvitationContent,
              }
            : item
        )
      );

      showMessage(
        nextStatus
          ? "Undangan berhasil dipublikasikan. Tamu sekarang dapat membuka URL undangan."
          : "Publikasi dibatalkan. Tamu tidak dapat membuka undangan."
      );
    } catch (error) {
      console.error(error);
      showMessage("Terjadi kesalahan saat mengubah publikasi.");
    } finally {
      setPublishingInvitationId("");
    }
  }

  function updateEditorField(
    field: keyof InvitationContent,
    value: string
  ) {
    setEditorContent((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function selectPage(label: string) {
    setActivePage(label);
    setMobileMenu(false);
  }

  const pageDescriptions: Record<string, string> = {
    Dashboard: "Ringkasan aktivitas dan performa wedding organizer Anda.",
    "Proyek Wedding": "Kelola seluruh proyek pernikahan klien Anda.",
    "Undangan Digital": "Kelola undangan digital dari setiap proyek wedding.",
    "QR Wedding Album": "Kelola album foto dan video bersama tamu undangan.",
    "Media & Galeri": "Kelola seluruh media dari proyek wedding.",
    Pengaturan: "Pengaturan operasional Wedding Organizer.",
  };

  return (
    <main className="app-shell">
      {mobileMenu && (
        <button
          className="mobile-overlay"
          aria-label="Tutup menu"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">W.</div>
          <div>
            <div className="brand-name">WEDDING</div>
            <div className="brand-subtitle">ORGANIZER STUDIO</div>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <div className="workspace-card">
          <div className="workspace-icon">W</div>
          <div className="workspace-info">
            <strong>My Organization</strong>
            <span>Personal Workspace</span>
          </div>
          <span className="workspace-arrow">⌄</span>
        </div>

        {["MAIN", "MANAGEMENT"].map((section) => (
          <div key={section}>
            <div className="nav-heading">
              {section === "MAIN" ? "MENU UTAMA" : "MANAJEMEN"}
            </div>

            <nav className="nav-list">
              {navigation
                .filter((item) => item.section === section)
                .map((item) => (
                  <button
                    key={item.label}
                    onClick={() => selectPage(item.label)}
                    className={`nav-item ${
                      activePage === item.label ? "nav-active" : ""
                    }`}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    <span>{item.label}</span>
                    {item.label === "Proyek Wedding" && (
                      <span className="nav-count">{projects.length}</span>
                    )}
                  </button>
                ))}
            </nav>
          </div>
        ))}

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">✧</div>
            <strong>Butuh bantuan?</strong>
            <p>Kelola acara lebih mudah dengan workspace Anda.</p>
            <button onClick={() => showMessage("Pusat bantuan segera tersedia.")}>
              Pusat Bantuan →
            </button>
          </div>

          <div className="profile">
            <div className="profile-avatar">EO</div>
            <div className="profile-info">
              <strong>Administrator</strong>
              <span title={userEmail}>{userEmail}</span>
            </div>
            <button className="logout-button" onClick={onLogout}>
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Buka menu"
            >
              ☰
            </button>
            <div className="breadcrumb">
              Workspace <span>/</span>{" "}
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="today-label">
              <span>◷</span>
              {today}
            </div>
            <button
              className="notification-button"
              aria-label="Notifikasi"
              onClick={() => showMessage("Belum ada notifikasi baru.")}
            >
              ♧
              <span />
            </button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">YOUR WEDDING WORKSPACE</div>
              <h1>{activePage}</h1>
              <p>{pageDescriptions[activePage]}</p>
            </div>

            <button
              className="primary-button"
              onClick={() => setShowModal(true)}
            >
              <span>＋</span> Buat Proyek Baru
            </button>
          </div>

          {activePage === "Dashboard" && (
            <>
              <div className="welcome-banner">
                <div className="welcome-content">
                  <div className="welcome-eyebrow">
                    MONDAY INSPIRATION · WEDDING MANAGEMENT
                  </div>
                  <h2>
                    Setiap momen istimewa,
                    <br />
                    dimulai dari perencanaan terbaik.
                  </h2>
                  <p>
                    Pantau proyek, kelola undangan, dan abadikan
                    setiap cerita pernikahan dalam satu tempat.
                  </p>
                  <button
                    className="banner-button"
                    onClick={() => setActivePage("Proyek Wedding")}
                  >
                    Lihat Proyek Wedding <span>→</span>
                  </button>
                </div>
                <div className="banner-decoration">
                  <div className="banner-circle circle-one" />
                  <div className="banner-circle circle-two" />
                  <div className="banner-flower">✿</div>
                  <div className="banner-caption">THE ART OF CELEBRATION</div>
                </div>
              </div>

              <div className="section-heading">
                <div>
                  <h2>Overview</h2>
                  <p>Ringkasan operasional wedding organizer Anda.</p>
                </div>
                <span className="period-label">SEMUA WAKTU</span>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Proyek</span>
                    <div className="stat-icon gold">♧</div>
                  </div>
                  <div className="stat-number">{projects.length}</div>
                  <div className="stat-note">Seluruh proyek wedding</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Proyek Aktif</span>
                    <div className="stat-icon green">◉</div>
                  </div>
                  <div className="stat-number">{activeCount}</div>
                  <div className="stat-note">Sedang berlangsung</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Persiapan</span>
                    <div className="stat-icon blue">◷</div>
                  </div>
                  <div className="stat-number">{preparationCount}</div>
                  <div className="stat-note">Menunggu pelaksanaan</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Selesai</span>
                    <div className="stat-icon purple">✓</div>
                  </div>
                  <div className="stat-number">{completedCount}</div>
                  <div className="stat-note">Acara telah terlaksana</div>
                </div>
              </div>

              <div className="section-heading project-heading">
                <div>
                  <h2>Proyek Wedding Terbaru</h2>
                  <p>Daftar proyek yang sedang Anda kelola.</p>
                </div>
                <button
                  className="text-button"
                  onClick={() => setActivePage("Proyek Wedding")}
                >
                  Lihat Semua →
                </button>
              </div>

              <ProjectTable
                projects={projects.slice(0, 4)}
                onSelect={() => setActivePage("Proyek Wedding")}
              />

              <div className="bottom-grid">
                <div className="bottom-card">
                  <div className="bottom-card-heading">
                    <div>
                      <h3>Modul Workspace</h3>
                      <p>Akses fitur utama dengan cepat.</p>
                    </div>
                    <span>✧</span>
                  </div>
                  <div className="module-list">
                    <button onClick={() => setActivePage("Undangan Digital")}>
                      <div className="module-icon">▤</div>
                      <div>
                        <strong>Undangan Digital</strong>
                        <span>Buat dan kelola undangan online</span>
                      </div>
                      <span className="module-arrow">→</span>
                    </button>
                    <button onClick={() => setActivePage("QR Wedding Album")}>
                      <div className="module-icon">▦</div>
                      <div>
                        <strong>QR Wedding Album</strong>
                        <span>Galeri foto bersama para tamu</span>
                      </div>
                      <span className="module-arrow">→</span>
                    </button>
                  </div>
                </div>

                <div className="bottom-card inspiration-card">
                  <div className="inspiration-label">A NOTE FOR TODAY</div>
                  <div className="inspiration-quote">
                    “The best memories are made when every detail is
                    thoughtfully planned.”
                  </div>
                  <div className="inspiration-line" />
                  <span>WEDDING ORGANIZER STUDIO</span>
                </div>
              </div>
            </>
          )}

          {activePage === "Proyek Wedding" && (
            <>
              <div className="section-heading project-page-heading">
                <div>
                  <h2>Semua Proyek</h2>
                  <p>Kelola data acara dan informasi pasangan.</p>
                </div>
                <span className="period-label">{projects.length} PROYEK</span>
              </div>
              <div className="search-bar">
                <span>⌕</span>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama pasangan, acara, atau lokasi..."
                />
              </div>
              <ProjectTable
                projects={filteredProjects}
                onSelect={() => showMessage("Detail proyek akan tersedia pada tahap berikutnya.")}
              />
            </>
          )}

          {activePage === "Undangan Digital" && (
            <section className="invitation-workspace">
              <div className="invitation-intro">
                <div>
                  <div className="eyebrow">DIGITAL INVITATION STUDIO</div>
                  <h2>Kelola Undangan Digital</h2>
                  <p>Buat undangan elegan yang terhubung dengan proyek wedding Anda.</p>
                </div>
                <div className="invitation-total">
                  <span>Total Undangan</span>
                  <strong>{invitations.length}</strong>
                </div>
              </div>

              <div className="invitation-create-card">
                <div className="invitation-section-heading">
                  <div>
                    <div className="eyebrow">NEW INVITATION</div>
                    <h3>Buat Undangan Baru</h3>
                    <p>Satu proyek wedding hanya memiliki satu undangan.</p>
                  </div>
                  <span className="invitation-step">01 / CREATE</span>
                </div>

                <label className="invitation-label">Pilih Proyek Wedding</label>
                <select
                  className="invitation-select"
                  value={selectedWeddingId}
                  onChange={(e) => setSelectedWeddingId(e.target.value)}
                >
                  <option value="">Pilih proyek wedding...</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.couple} — {project.date}
                    </option>
                  ))}
                </select>

                {selectedWeddingId && (() => {
                  const project = projects.find(
                    (item) => item.id === selectedWeddingId
                  );
                  return project ? (
                    <div className="invitation-project-preview">
                      <strong>{project.couple}</strong>
                      <span>{project.event} · {project.venue}</span>
                      <span>{project.date}</span>
                    </div>
                  ) : null;
                })()}

                <div className="invitation-section-heading template-heading">
                  <div>
                    <h3>Pilih Template</h3>
                    <p>Pilih desain awal undangan.</p>
                  </div>
                </div>

                <div className="invitation-template-grid">
                  <button
                    type="button"
                    className={selectedTemplate === "minimalist" ? "invitation-template selected" : "invitation-template"}
                    onClick={() => setSelectedTemplate("minimalist")}
                  >
                    <div className="template-preview template-minimal">
                      <span>THE WEDDING OF</span>
                      <strong>A &amp; C</strong>
                      <i>Save the Date</i>
                    </div>
                    <strong>Minimalist</strong>
                    <span>Modern · Clean · Timeless</span>
                    {selectedTemplate === "minimalist" && <b className="template-selected">TERPILIH</b>}
                  </button>

                  <button
                    type="button"
                    className={selectedTemplate === "floral" ? "invitation-template selected" : "invitation-template"}
                    onClick={() => setSelectedTemplate("floral")}
                  >
                    <div className="template-preview template-floral">
                      <span>THE WEDDING OF</span>
                      <strong>A &amp; C</strong>
                      <i>Our Special Day</i>
                    </div>
                    <strong>Floral Elegant</strong>
                    <span>Romantic · Soft · Graceful</span>
                    {selectedTemplate === "floral" && <b className="template-selected">TERPILIH</b>}
                  </button>

                  <button
                    type="button"
                    className={selectedTemplate === "traditional" ? "invitation-template selected" : "invitation-template"}
                    onClick={() => setSelectedTemplate("traditional")}
                  >
                    <div className="template-preview template-traditional">
                      <span>UNDANGAN PERNIKAHAN</span>
                      <strong>A &amp; C</strong>
                      <i>Dengan Hormat</i>
                    </div>
                    <strong>Traditional Indonesian</strong>
                    <span>Classic · Cultural · Elegant</span>
                    {selectedTemplate === "traditional" && <b className="template-selected">TERPILIH</b>}
                  </button>
                </div>

                <div className="invitation-create-actions">
                  <span>Undangan akan disimpan sebagai Draft.</span>
                  <button
                    type="button"
                    className="primary-button"
                    disabled={savingInvitation || projects.length === 0}
                    onClick={createInvitation}
                  >
                    {savingInvitation ? "Menyimpan..." : "Buat Undangan"}
                  </button>
                </div>
              </div>

              {editingInvitationId && (
                <div className="invitation-editor-card">
                  <div className="invitation-section-heading">
                    <div>
                      <div className="eyebrow">INVITATION EDITOR</div>
                      <h3>Edit Isi Undangan</h3>
                      <p>Lengkapi informasi pasangan dan acara pernikahan.</p>
                    </div>
                    <button
                      type="button"
                      className="editor-back-button"
                      onClick={() => setEditingInvitationId("")}
                    >
                      ← Kembali
                    </button>
                  </div>

                  <div className="editor-form-section">
                    <h4>Informasi Mempelai</h4>
                    <div className="editor-form-grid">
                      <label>
                        Nama Mempelai Pria
                        <input
                          value={editorContent.groom_name}
                          onChange={(e) => updateEditorField("groom_name", e.target.value)}
                          placeholder="Nama lengkap mempelai pria"
                        />
                      </label>
                      <label>
                        Nama Mempelai Wanita
                        <input
                          value={editorContent.bride_name}
                          onChange={(e) => updateEditorField("bride_name", e.target.value)}
                          placeholder="Nama lengkap mempelai wanita"
                        />
                      </label>
                      <label>
                        Orang Tua Mempelai Pria
                        <input
                          value={editorContent.groom_parents}
                          onChange={(e) => updateEditorField("groom_parents", e.target.value)}
                          placeholder="Putra dari Bapak ... dan Ibu ..."
                        />
                      </label>
                      <label>
                        Orang Tua Mempelai Wanita
                        <input
                          value={editorContent.bride_parents}
                          onChange={(e) => updateEditorField("bride_parents", e.target.value)}
                          placeholder="Putri dari Bapak ... dan Ibu ..."
                        />
                      </label>
                    </div>
                  </div>

                  <div className="editor-form-section">
                    <h4>Foto Pasangan</h4>
                    <label>
                      URL Foto Utama
                      <input
                        type="url"
                        value={editorContent.main_photo_url}
                        onChange={(e) => updateEditorField("main_photo_url", e.target.value)}
                        placeholder="https://alamat-foto.com/foto.jpg"
                      />
                    </label>
                    <p className="editor-help">
                      Masukkan URL foto yang dapat diakses publik. Upload foto langsung akan kita bangun pada tahap berikutnya.
                    </p>
                    {editorContent.main_photo_url && (
                      <img
                        className="editor-photo-preview"
                        src={editorContent.main_photo_url}
                        alt="Preview foto pasangan"
                      />
                    )}
                  </div>

                  <div className="editor-form-section">
                    <h4>Jadwal Akad Nikah</h4>
                    <div className="editor-form-grid">
                      <label>
                        Tanggal Akad
                        <input
                          type="date"
                          value={editorContent.akad_date}
                          onChange={(e) => updateEditorField("akad_date", e.target.value)}
                        />
                      </label>
                      <label>
                        Waktu Akad
                        <input
                          type="time"
                          value={editorContent.akad_time}
                          onChange={(e) => updateEditorField("akad_time", e.target.value)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="editor-form-section">
                    <h4>Jadwal Resepsi</h4>
                    <div className="editor-form-grid">
                      <label>
                        Tanggal Resepsi
                        <input
                          type="date"
                          value={editorContent.reception_date}
                          onChange={(e) => updateEditorField("reception_date", e.target.value)}
                        />
                      </label>
                      <label>
                        Waktu Resepsi
                        <input
                          type="time"
                          value={editorContent.reception_time}
                          onChange={(e) => updateEditorField("reception_time", e.target.value)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="editor-form-section">
                    <h4>Lokasi Acara</h4>
                    <div className="editor-form-grid">
                      <label>
                        Nama Gedung / Tempat
                        <input
                          value={editorContent.venue_name}
                          onChange={(e) => updateEditorField("venue_name", e.target.value)}
                          placeholder="Nama tempat acara"
                        />
                      </label>
                      <label>
                        Link Google Maps
                        <input
                          type="url"
                          value={editorContent.maps_url}
                          onChange={(e) => updateEditorField("maps_url", e.target.value)}
                          placeholder="https://maps.google.com/..."
                        />
                      </label>
                    </div>
                    <label>
                      Alamat Lengkap
                      <textarea
                        value={editorContent.venue_address}
                        onChange={(e) => updateEditorField("venue_address", e.target.value)}
                        placeholder="Alamat lengkap lokasi acara"
                        rows={3}
                      />
                    </label>
                  </div>

                  <div className="editor-form-section">
                    <h4>Konten Undangan</h4>
                    <label>
                      Kata Pembuka
                      <textarea
                        value={editorContent.greeting}
                        onChange={(e) => updateEditorField("greeting", e.target.value)}
                        rows={3}
                      />
                    </label>
                    <label>
                      Cerita Pasangan
                      <textarea
                        value={editorContent.story}
                        onChange={(e) => updateEditorField("story", e.target.value)}
                        placeholder="Tuliskan cerita singkat perjalanan cinta pasangan..."
                        rows={5}
                      />
                    </label>
                  </div>

                  <div className="editor-save-actions">
                    <span>Pastikan informasi sudah benar sebelum disimpan.</span>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={savingEditor}
                      onClick={saveInvitationEditor}
                    >
                      {savingEditor ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                  </div>
                </div>
              )}


              {previewInvitation && (
                <div className={`invitation-preview-card preview-${previewInvitation.template}`}>
                  <div className="invitation-preview-toolbar">
                    <div>
                      <div className="eyebrow">INVITATION PREVIEW</div>
                      <h3>Preview Undangan Digital</h3>
                      <p>Pratinjau ini belum dipublikasikan.</p>
                    </div>
                    <button type="button" className="editor-back-button"
                      onClick={() => setPreviewInvitation(null)}>
                      Tutup Preview
                    </button>
                  </div>

                  <div className="invitation-preview-paper">
                    <div className="preview-decoration">✦</div>
                    <span className="preview-overline">
                      {previewInvitation.template === "traditional"
                        ? "UNDANGAN PERNIKAHAN" : "THE WEDDING OF"}
                    </span>

                    {previewInvitation.content.main_photo_url && (
                      <img className="preview-main-photo"
                        src={previewInvitation.content.main_photo_url}
                        alt="Foto pasangan" />
                    )}

                    <h2>
                      {previewInvitation.content.groom_name || "Nama Mempelai Pria"}
                      <span className="preview-and">&</span>
                      {previewInvitation.content.bride_name || "Nama Mempelai Wanita"}
                    </h2>

                    <p className="preview-greeting">
                      {previewInvitation.content.greeting || "Dengan penuh kebahagiaan, kami mengundang Anda."}
                    </p>

                    {(previewInvitation.content.groom_parents || previewInvitation.content.bride_parents) && (
                      <div className="preview-parents">
                        {previewInvitation.content.groom_parents && <p>{previewInvitation.content.groom_parents}</p>}
                        {previewInvitation.content.bride_parents && <p>{previewInvitation.content.bride_parents}</p>}
                      </div>
                    )}

                    <div className="preview-event-grid">
                      <div>
                        <span>AKAD NIKAH</span>
                        <strong>{previewInvitation.content.akad_date || "Tanggal belum diisi"}</strong>
                        <p>{previewInvitation.content.akad_time || "Waktu belum diisi"}</p>
                      </div>
                      <div>
                        <span>RESEPSI</span>
                        <strong>{previewInvitation.content.reception_date || "Tanggal belum diisi"}</strong>
                        <p>{previewInvitation.content.reception_time || "Waktu belum diisi"}</p>
                      </div>
                    </div>

                    <div className="preview-venue">
                      <span>LOKASI ACARA</span>
                      <h3>{previewInvitation.content.venue_name || "Nama lokasi belum diisi"}</h3>
                      <p>{previewInvitation.content.venue_address || "Alamat belum diisi"}</p>
                      {previewInvitation.content.maps_url && (
                        <a href={previewInvitation.content.maps_url}
                          target="_blank" rel="noreferrer">
                          Buka Google Maps ↗
                        </a>
                      )}
                    </div>

                    {previewInvitation.content.story && (
                      <div className="preview-story">
                        <span>OUR STORY</span>
                        <p>{previewInvitation.content.story}</p>
                      </div>
                    )}

                    <div className="preview-closing">
                      Terima kasih atas doa dan kehadiran Anda.
                    </div>
                    <div className="preview-decoration">✦</div>
                  </div>
                </div>
              )}

              <div className="invitation-list-card">
                <div className="invitation-section-heading">
                  <div>
                    <div className="eyebrow">YOUR INVITATIONS</div>
                    <h3>Daftar Undangan</h3>
                  </div>
                </div>

                {invitations.length === 0 ? (
                  <div className="invitation-empty">
                    <span>▤</span>
                    <strong>Belum ada undangan digital</strong>
                    <p>Buat undangan pertama dari proyek wedding yang tersedia.</p>
                  </div>
                ) : (
                  <div className="invitation-list">
                    {invitations.map((invitation) => {
                      const project = projects.find(
                        (item) => item.id === invitation.wedding_id
                      );
                      const names = {
                        minimalist: "Minimalist",
                        floral: "Floral Elegant",
                        traditional: "Traditional Indonesian",
                      };

                      return (
                        <div className="invitation-list-item" key={invitation.id}>
                          <div className="invitation-list-icon">▤</div>
                          <div className="invitation-list-info">
                            <strong>{project?.couple || "Proyek Wedding"}</strong>
                            <span>{names[invitation.template]} · /undangan/{invitation.slug}</span>
                          </div>
                          <button
                            type="button"
                            className="invitation-preview-button"
                            onClick={() => setPreviewInvitation(invitation)}
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            className="invitation-edit-button"
                            onClick={() => openInvitationEditor(invitation)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="invitation-edit-button"
                            disabled={publishingInvitationId === invitation.id}
                            onClick={() => toggleInvitationPublication(invitation)}
                          >
                            {publishingInvitationId === invitation.id
                              ? "Memproses..."
                              : invitation.is_published
                                ? "Batalkan Publikasi"
                                : "Publikasikan"}
                          </button>
                          <a
                            className="invitation-preview-button"
                            href={`/undangan/${invitation.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: "inline-block",
                              textDecoration: "none",
                              opacity: invitation.is_published ? 1 : 0.45,
                              pointerEvents: invitation.is_published ? "auto" : "none",
                            }}
                          >
                            Buka URL
                          </a>
                          <span className={invitation.is_published ? "invitation-status published" : "invitation-status draft"}>
                            {invitation.is_published ? "Published" : "Draft"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {activePage === "QR Wedding Album" && (
            <section className="album-workspace">
              <div className="album-intro">
                <div>
                  <div className="eyebrow">QR WEDDING ALBUM STUDIO</div>
                  <h2>Kelola QR Wedding Album</h2>
                  <p>Buat album dan bagikan QR Code kepada tamu.</p>
                </div>
                <div className="album-total">
                  <span>Total Album</span>
                  <strong>{albums.length}</strong>
                </div>
              </div>

              <div className="album-create-card">
                <div className="eyebrow">CREATE NEW ALBUM</div>
                <h3>Buat Album Wedding</h3>
                <p>Satu proyek hanya dapat memiliki satu album.</p>
                <label className="album-label">Pilih Proyek Wedding</label>
                <select className="album-select" value={selectedAlbumWeddingId}
                  onChange={(e) => setSelectedAlbumWeddingId(e.target.value)}>
                  <option value="">Pilih proyek wedding...</option>
                  {projects.filter((p) => !albums.some((a) => a.wedding_id === p.id))
                    .map((p) => <option key={p.id} value={p.id}>{p.couple} — {p.date}</option>)}
                </select>
                <button className="primary-button album-create-button"
                  disabled={savingAlbum || !selectedAlbumWeddingId}
                  onClick={createAlbum}>
                  {savingAlbum ? "Membuat Album..." : "+ Buat Album dan QR Code"}
                </button>
              </div>

              <div className="album-content-grid">
                <div className="album-list-card">
                  <div className="eyebrow">YOUR ALBUMS</div>
                  <h3>Daftar Album</h3>
                  {albums.length === 0 ? (
                    <div className="album-empty">
                      <strong>Belum ada album</strong>
                      <p>Pilih proyek wedding untuk membuat album pertama.</p>
                    </div>
                  ) : (
                    <div className="album-list">
                      {albums.map((album) => {
                        const project = projects.find((p) => p.id === album.wedding_id);
                        return (
                          <div key={album.id}
                            className={`album-list-item ${selectedAlbumId === album.id ? "selected" : ""}`}>
                            <button className="album-select-item"
                              onClick={() => setSelectedAlbumId(album.id)}>
                              <strong>{project?.couple || "Wedding Album"}</strong>
                              <span>{project?.event || "Album Wedding"}</span>
                              <small>{album.slug}</small>
                            </button>
                            <span className={album.is_active ? "album-active" : "album-inactive"}>
                              {album.is_active ? "Aktif" : "Nonaktif"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="album-qr-card">
                  <div className="eyebrow">ALBUM QR CODE</div>
                  <h3>QR Code Album</h3>
                  {(() => {
                    const album = albums.find((a) => a.id === selectedAlbumId);
                    if (!album) return <div className="album-empty">Pilih album terlebih dahulu.</div>;

                    const project = projects.find((p) => p.id === album.wedding_id);
                    const url = `${typeof window !== "undefined" ? window.location.origin : ""}/album/${album.slug}`;

                    return (
                      <>
                        <div className="album-qr-project">
                          <strong>{project?.couple || "Wedding Album"}</strong>
                          <span>{project?.event || "Album pernikahan"}</span>
                        </div>
                        {albumQr
                          ? <img className="album-qr-image" src={albumQr} alt="QR Code Wedding Album" />
                          : <div className="album-qr-loading">Menyiapkan QR Code...</div>}
                        <div className="album-url-label">LINK ALBUM</div>
                        <div className="album-url">{url}</div>
                        <div className="album-qr-actions">
                          {albumQr && <a className="primary-button" href={albumQr}
                            download={`QR-${album.slug}.png`}>Unduh QR PNG</a>}
                          <button className="album-secondary-button"
                            onClick={() => navigator.clipboard.writeText(url)
                              .then(() => showMessage("Link berhasil disalin."))
                              .catch(() => showMessage("Gagal menyalin link."))}>
                            Salin Link
                          </button>
                        </div>
                        <button className="album-status-button"
                          disabled={updatingAlbumId === album.id}
                          onClick={() => toggleAlbumStatus(album)}>
                          {updatingAlbumId === album.id ? "Memproses..." :
                            album.is_active ? "Nonaktifkan Album" : "Aktifkan Album"}
                        </button>
                        <p className="album-note">Fitur unggah foto dan video akan ditambahkan setelah tahap QR ini selesai.</p>
                      </>
                    );
                  })()}
                </div>
              </div>
            </section>
          )}

          {activePage === "Media & Galeri" && (
            <section style={{ display: "grid", gap: 20 }}>
              <div>
                <div className="eyebrow">ALBUM MODERATION</div>
                <h2>Media & Galeri</h2>
                <p>Periksa dan kelola foto yang dikirim melalui QR Wedding Album.</p>
              </div>

              <div className="workspace-card" style={{ padding: 20 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 600 }}>
                  Pilih proyek wedding
                </label>
                <select
                  value={selectedAlbumId}
                  onChange={(event) => setSelectedAlbumId(event.target.value)}
                  style={{ width: "100%", maxWidth: 480, padding: 12, borderRadius: 8 }}
                >
                  <option value="">Pilih album</option>
                  {albums.map((album) => {
                    const project = projects.find((item) => item.id === album.wedding_id);
                    return (
                      <option key={album.id} value={album.id}>
                        {project?.couple || album.slug}
                      </option>
                    );
                  })}
                </select>

                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                  <button className="primary-button" onClick={loadModeration} disabled={!selectedAlbumId || moderationLoading}>
                    {moderationLoading ? "Memuat..." : "Muat Media"}
                  </button>
                  <button className="secondary-button" onClick={() => setActivePage("QR Wedding Album")}>
                    Buka QR Album
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {[
                  ["pending", "Menunggu persetujuan"],
                  ["visible", "Sudah tampil"],
                  ["hidden", "Disembunyikan"],
                  ["rejected", "Ditolak"],
                  ["all", "Semua"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={moderationFilter === value ? "primary-button" : "secondary-button"}
                    onClick={() => setModerationFilter(value)}
                  >
                    {label}
                    {value === "pending" ? ` (${moderationItems.filter((item) => item.status === "pending").length})` : ""}
                  </button>
                ))}
              </div>

              {moderationLoading && <p>Memuat media album...</p>}

              {!moderationLoading && !selectedAlbumId && (
                <p>Pilih proyek wedding terlebih dahulu.</p>
              )}

              {!moderationLoading && selectedAlbumId && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 16 }}>
                  {moderationItems
                    .filter((item) => moderationFilter === "all" || item.status === moderationFilter)
                    .map((item) => (
                      <article key={item.id} className="workspace-card" style={{ padding: 12, minWidth: 0 }}>
                        <img
                          src={item.url}
                          alt={item.caption || "Foto album wedding"}
                          style={{ width: "100%", height: 190, objectFit: "cover", borderRadius: 8, background: "#eee" }}
                        />
                        <div style={{ padding: "10px 2px" }}>
                          <strong>{item.uploader_name || "Tamu"}</strong>
                          <p style={{ margin: "5px 0", overflowWrap: "anywhere" }}>
                            {item.caption || "Tidak ada keterangan"}
                          </p>
                          <small>Status: {item.status}</small>
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                          {item.status !== "visible" && (
                            <button className="primary-button" disabled={moderationBusyId === item.id} onClick={() => moderateMedia(item.id, "approve")}>
                              Setujui
                            </button>
                          )}
                          {item.status === "visible" && (
                            <button className="secondary-button" disabled={moderationBusyId === item.id} onClick={() => moderateMedia(item.id, "hide")}>
                              Sembunyikan
                            </button>
                          )}
                          {item.status !== "rejected" && (
                            <button className="secondary-button" disabled={moderationBusyId === item.id} onClick={() => moderateMedia(item.id, "reject")}>
                              Tolak
                            </button>
                          )}
                          <button className="secondary-button" disabled={moderationBusyId === item.id} onClick={() => moderateMedia(item.id, "delete")}>
                            Hapus
                          </button>
                        </div>
                      </article>
                    ))}
                </div>
              )}

              {!moderationLoading && selectedAlbumId &&
                moderationItems.filter((item) => moderationFilter === "all" || item.status === moderationFilter).length === 0 && (
                  <p>Belum ada media pada kategori ini.</p>
                )}
            </section>
          )}

          {activePage === "Pengaturan" && (
            <div className="module-placeholder">
              <div className="placeholder-symbol">⚙</div>
              <div className="eyebrow">WORKSPACE MODULE</div>
              <h2>Pengaturan</h2>
              <p>Pengaturan workspace akan tersedia pada tahap berikutnya.</p>
            </div>
          )}

          <footer className="footer">
            <span>© 2026 WEDDING ORGANIZER STUDIO</span>
            <span>Made for beautiful moments.</span>
          </footer>
        </div>
      </section>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <div
            className="project-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="eyebrow">NEW WEDDING PROJECT</div>
                <h2>Buat Proyek Wedding</h2>
                <p>Masukkan informasi dasar pasangan dan acara.</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={createProject}>
              <label>Nama Pasangan</label>
              <input
                required
                placeholder="Contoh: Aditya & Citra"
                value={form.couple}
                onChange={(e) =>
                  setForm({ ...form, couple: e.target.value })
                }
              />

              <label>Jenis Acara</label>
              <select
                value={form.event}
                onChange={(e) =>
                  setForm({ ...form, event: e.target.value })
                }
              >
                <option>Wedding Celebration</option>
                <option>Akad & Resepsi</option>
                <option>Wedding Reception</option>
                <option>Engagement</option>
              </select>

              <label>Tanggal Acara</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) =>
                  setForm({ ...form, date: e.target.value })
                }
              />

              <label>Lokasi Acara</label>
              <input
                required
                placeholder="Nama gedung atau venue"
                value={form.venue}
                onChange={(e) =>
                  setForm({ ...form, venue: e.target.value })
                }
              />

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setShowModal(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={savingProject}
                >
                  {savingProject ? "Menyimpan..." : "Simpan Proyek"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {notification && (
        <div className="toast">
          <span>✓</span> {notification}
        </div>
      )}
    </main>
  );
}

function ProjectTable({
  projects,
  onSelect,
}: {
  projects: Project[];
  onSelect: () => void;
}) {
  return (
    <div className="table-card">
      <div className="project-table-wrap">
        <table className="project-table">
          <thead>
            <tr>
              <th>PASANGAN</th>
              <th>JENIS ACARA</th>
              <th>TANGGAL</th>
              <th>LOKASI</th>
              <th>STATUS</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <tr key={project.id}>
                <td>
                  <div className="couple-cell">
                    <div className="couple-avatar">{project.initials}</div>
                    <strong>{project.couple}</strong>
                  </div>
                </td>
                <td>{project.event}</td>
                <td>{project.date}</td>
                <td>{project.venue}</td>
                <td>
                  <span
                    className={`status status-${project.status.toLowerCase()}`}
                  >
                    <span />
                    {project.status}
                  </span>
                </td>
                <td>
                  <button
                    className="row-action"
                    onClick={onSelect}
                    aria-label={`Lihat ${project.couple}`}
                  >
                    →
                  </button>
                </td>
              </tr>
            ))}
            {projects.length === 0 && (
              <tr>
                <td colSpan={6} className="empty-state">
                  Tidak ada proyek yang cocok dengan pencarian.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>Menampilkan {projects.length} proyek</span>
        <span>Data workspace</span>
      </div>
    </div>
  );
}
