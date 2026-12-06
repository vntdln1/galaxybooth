"use client";
/* eslint-disable @next/next/no-img-element */

import { type ChangeEvent, type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { canAdvance, isImageSource, nextPhotoSlots, type StripSize } from "@/lib/strip";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { entitlementLabel, fitInside, frameTreatment, downloadReady, type Redemption } from "@/lib/booth-presentation";
import { buildTrakteerPaymentUrl } from "@/lib/trakteer-checkout";
import GalaxyAccount from "./GalaxyAccount";

type TemplateId = "nebula" | "lunar" | "aurora" | "cosmic" | "orbit" | "stardust" | "nova" | "void";
type FilterId = "natural" | "hd-glow" | "soft-focus" | "doll-glow" | "soft-pink" | "milky" | "peach" | "lavender" | "berry" | "coquette" | "film" | "mono";
type Template = { id: TemplateId; name: string; caption: string; accent: string; paper: string; ink: string };

const TRAKTEER_URL = "https://trakteer.id/vnmr0day";
const TEMPLATES: Template[] = [
  { id: "nebula", name: "Nebula Pop", caption: "Ungu galaksi dengan kilau nebula", accent: "#C084FC", paper: "#F8F2FF", ink: "#241044" },
  { id: "lunar", name: "Lunar Note", caption: "Catatan bulan yang bersih dan lembut", accent: "#F5D78E", paper: "#FFF9E8", ink: "#3A2D0F" },
  { id: "aurora", name: "Aurora Mint", caption: "Cahaya aurora dingin", accent: "#5EEAD4", paper: "#E9FFFC", ink: "#0A3835" },
  { id: "cosmic", name: "Cosmic Cola", caption: "Gelap, manis, dan penuh bintang", accent: "#FB7185", paper: "#251321", ink: "#FFF4F6" },
  { id: "orbit", name: "Orbit Club", caption: "Lembar foto ala klub antariksa", accent: "#60A5FA", paper: "#EDF5FF", ink: "#102C57" },
  { id: "stardust", name: "Stardust", caption: "Butiran cahaya warna-warni", accent: "#F9A8D4", paper: "#FFF0F8", ink: "#571A3D" },
  { id: "nova", name: "Nova Frame", caption: "Bingkai merah muda yang meledak", accent: "#FB923C", paper: "#FFF3E8", ink: "#5A250A" },
  { id: "void", name: "Void Mono", caption: "Hitam putih untuk malam sunyi", accent: "#CBD5E1", paper: "#10131A", ink: "#F8FAFC" },
];
const FILTERS: Array<{ id: FilterId; name: string; vibe: string }> = [
  { id: "natural", name: "Natural", vibe: "asli tapi cakep" },
  { id: "hd-glow", name: "HD Glow", vibe: "terang, bening, fresh" },
  { id: "soft-focus", name: "Soft Focus", vibe: "halus, soft, calm" },
  { id: "doll-glow", name: "Doll Glow", vibe: "cerah, pink, glowing" },
  { id: "soft-pink", name: "Soft Pink", vibe: "pink tipis, gemes" },
  { id: "milky", name: "Milky", vibe: "lembut ala susu" },
  { id: "peach", name: "Peach Fuzz", vibe: "hangat dan manis" },
  { id: "lavender", name: "Lavender Haze", vibe: "ungu dreamy" },
  { id: "berry", name: "Berry Kiss", vibe: "berry bold" },
  { id: "coquette", name: "Coquette", vibe: "pita, flash, cute" },
  { id: "film", name: "Date Film", vibe: "film date malam" },
  { id: "mono", name: "Mono Chic", vibe: "hitam putih clean" },
];
const STICKER_GROUPS = [
  { label: "Galaksi", items: ["✦", "✧", "⋆", "☄", "🪐", "🌙", "☀️", "🌌", "🔭", "🚀", "🛸", "👾"] },
  { label: "Love", items: ["♡", "♥", "💗", "💘", "💞", "💌", "💋", "🫶", "🌹", "🎀", "💝", "✨"] },
  { label: "Party", items: ["🎉", "🎊", "🎈", "🎂", "🎁", "🍰", "🪩", "🎵", "🎧", "🍒", "🍓", "🧁"] },
  { label: "Cute", items: ["🐻", "🐰", "🐱", "🐶", "🐸", "🦋", "🌸", "🌼", "🌈", "☁️", "🍀", "🫧"] },
  { label: "Ekspresi", items: ["☺", "😆", "🥹", "😎", "🤩", "🥳", "😜", "😽", "🙈", "🤍", "💅", "🔥"] },
  { label: "Retro", items: ["★", "☮", "☯", "✌", "☻", "☹", "☕", "📼", "💿", "📷", "🎮", "🕹️"] },
];
const STICKERS = STICKER_GROUPS.flatMap((group) => group.items);

export default function GalaxyBooth() {
  const [stripSize, setStripSize] = useState<StripSize>("four");
  const [photos, setPhotos] = useState<string[]>([]);
  const [templateId, setTemplateId] = useState<TemplateId>("nebula");
  const [filter, setFilter] = useState<FilterId>("natural");
  const [cameraOn, setCameraOn] = useState(false);
  const [mirrorOn, setMirrorOn] = useState(true);
  const [timerSeconds, setTimerSeconds] = useState<0 | 3 | 5>(3);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [mode, setMode] = useState<"langsung" | "ldr">("langsung");
  const [roomSize, setRoomSize] = useState(2);
  const [roomCode, setRoomCode] = useState("");
  const [roomId, setRoomId] = useState("");
  const [syncedPhotos, setSyncedPhotos] = useState<Array<{ user_id: string; photo_index: number; strip_slot: number; photo_data: string }>>([]);
  const [inviteCode, setInviteCode] = useState("");
  const [sessionReady, setSessionReady] = useState(false);
  const [stickers, setStickers] = useState<string[]>([]);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "waiting" | "paid">("idle");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [now, setNow] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [exporting, setExporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const totalSlots = stripSize === "four" ? 4 : 3;
  const template = TEMPLATES.find((item) => item.id === templateId) ?? TEMPLATES[0];
  const slots = useMemo(() => Array.from({ length: totalSlots }, (_, index) => photos[index] ?? ""), [photos, totalSlots]);
  const previewSlots = useMemo(() => roomId ? Array.from({ length: totalSlots }, (_, index) => syncedPhotos.find((photo) => photo.strip_slot === index + 1)?.photo_data ?? "") : slots, [roomId, syncedPhotos, slots, totalSlots]);
  const canExport = canAdvance(roomId ? previewSlots : photos, stripSize);
  const completedPhotoCount = (roomId ? previewSlots : photos).filter(Boolean).length;
  const freeLabel = entitlementLabel(redemptions, now);
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 3200); };
  const refreshEntitlements = async () => {
    if (!supabase) return;
    const { data: session } = await supabase.auth.getUser();
    if (!session.user || session.user.is_anonymous) { setRedemptions([]); return; }
    const { data, error } = await supabase.from("galaxy_redeem_redemptions").select("benefit,pass_expires_at,remaining_free_exports");
    if (error) { notify("Status redeem belum bisa dimuat. Coba buka akun lagi."); return; }
    setRedemptions((data ?? []) as Redemption[]);
    setNow(Date.now());
  };
  useEffect(() => {
    const initial = window.setTimeout(() => void refreshEntitlements(), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const { data: listener } = supabase?.auth.onAuthStateChange(() => { window.setTimeout(() => void refreshEntitlements(), 0); }) ?? { data: null };
    return () => { window.clearTimeout(initial); window.clearInterval(timer); listener?.subscription.unsubscribe(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- refresh runs on mount and auth changes.
  useEffect(() => {
    if (cameraOn && videoRef.current && streamRef.current) videoRef.current.srcObject = streamRef.current;
  }, [cameraOn]);
  useEffect(() => () => { streamRef.current?.getTracks().forEach((track) => track.stop()); }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      setCameraOn(true);
      notify("Kamera siap. Ambil momenmu.");
    } catch { notify("Izin kamera belum diberikan. Kamu tetap bisa upload foto."); }
  };
  const captureShot = async () => {
    const video = videoRef.current;
    if (!video || !cameraOn || !video.videoWidth) {
      if (roomId) { notify("Di Multiplayer pakai kamera atau upload foto asli, jangan mode contoh."); return; }
      setPhotos((current) => nextPhotoSlots(current, stripSize));
      notify("Mode contoh ditambahkan. Nyalakan kamera untuk foto asli.");
      return;
    }
    if (photos.length >= totalSlots && !roomId) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return;
    if (mirrorOn) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", 0.82);
    if (!(await syncRoomPhoto(photo))) return;
    const photoIndex = photos.length + 1;
    setPhotos((current) => [...current, photo]);
    notify(`Foto ${photoIndex} tersimpan.`);
  };
  const triggerCapture = async () => {
    if (countdown !== null) return;
    if (timerSeconds === 0) { await captureShot(); return; }
    for (let remaining = timerSeconds; remaining > 0; remaining -= 1) {
      setCountdown(remaining);
      await pause(1000);
    }
    setCountdown(null);
    await captureShot();
  };
  const toggleSticker = (sticker: string) => {
    setStickers((current) => {
      if (current.includes(sticker)) return current.filter((item) => item !== sticker);
      if (current.length >= 8) { notify("Maksimal delapan stiker per strip."); return current; }
      return [...current, sticker];
    });
  };
  const uploadPhotos = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).slice(0, roomId ? 1 : totalSlots - photos.length);
    const selected = await Promise.all(files.map(readFileAsDataUrl));
    if (!selected.length) return;
    const accepted: string[] = [];
    for (const photo of selected) {
      if (await syncRoomPhoto(photo)) accepted.push(photo);
    }
    if (accepted.length) setPhotos((current) => [...current, ...accepted]);
    event.target.value = "";
    if (accepted.length) notify(`${accepted.length} foto ditambahkan.`);
  };
  const syncRoomPhoto = async (photoData: string): Promise<boolean> => {
    if (!roomId) return true;
    if (!supabase || !isImageSource(photoData)) return false;
    const { error } = await supabase.rpc("galaxy_save_turn_photo", {
      target_room_id: roomId,
      target_photo_data: photoData,
    });
    if (error) {
      notify(error.message);
      return false;
    }
    return true;
  };
  const useExamples = () => { setPhotos(Array.from({ length: totalSlots }, (_, index) => `sample-${index + 1}`)); notify("Foto contoh dimuat."); };
  const exportStrip = async () => {
    if (!canExport || exporting) return;
    setExporting(true);
    try {
      const canvas = document.createElement("canvas");
      const exportPhotoHeight = 420;
      const exportPhotoGap = 30;
      canvas.width = 900;
      canvas.height = 190 + totalSlots * (exportPhotoHeight + exportPhotoGap) + 110;
      const context = canvas.getContext("2d"); if (!context) return;
      context.fillStyle = template.paper; context.fillRect(0, 0, canvas.width, canvas.height);
      drawStripFrame(context, template, canvas.width, canvas.height);
      context.fillStyle = template.accent; context.font = "700 34px Arial"; context.fillText("GALAXY", 78, 98);
      context.fillStyle = template.paper; context.font = "18px Arial"; context.fillText("PHOTOBOOTH · INDONESIA", 78, 128);
      for (const [index, photo] of previewSlots.entries()) {
        const y = 165 + index * (exportPhotoHeight + exportPhotoGap);
        context.fillStyle = photo ? template.accent : "#48556D"; context.fillRect(78, y, 744, exportPhotoHeight);
        if (isImageSource(photo)) { const image = await loadImage(photo).catch(() => null); if (image) { context.save(); context.beginPath(); context.roundRect(78, y, 744, exportPhotoHeight, frameTreatment(template.id).radius); context.clip(); context.filter = canvasFilter(filter); drawContain(context, image, 78, y, 744, exportPhotoHeight); context.restore(); drawPhotoFrame(context, template, 78, y, 744, exportPhotoHeight); continue; } }
        context.fillStyle = template.ink; context.font = "700 72px Arial"; context.fillText(photo ? `0${index + 1}` : "?", 408, y + exportPhotoHeight / 2 + 24);
      }
      stickers.forEach((sticker, index) => {
        context.fillStyle = template.accent;
        context.font = "38px Arial";
        context.fillText(sticker, 100 + (index % 4) * 190, 190 + Math.floor(index / 4) * 950);
      });
      context.fillStyle = template.paper;
      context.font = "18px Arial";
      context.fillText("DIBUAT DI GALAXY PHOTOBOOTH", 78, canvas.height - 74);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("File strip belum dapat dibuat.");
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(URL.createObjectURL(blob));
      notify("Strip siap. Ketuk Simpan strip PNG di bawah untuk menyimpan file.");
      window.setTimeout(() => downloadRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Gagal menyiapkan gambar. Coba lagi.");
    } finally { setExporting(false); }
  };
  const openPayment = async () => {
    if (!canExport) return;
    try {
      await ensureAnonymousSession();
      if (!supabase) return;
      const { data: claim, error: claimError } = await supabase.rpc("galaxy_claim_free_export");
      if (claimError) throw claimError;
      if (claim?.granted) {
        notify(claim.benefit === "day_pass" ? "Free pass aktif. File lagi disiapin." : `Satu jatah free kepakai. Sisa ${claim.remaining ?? 0}.`);
        void refreshEntitlements();
        void exportStrip();
        return;
      }
      const { data, error } = await supabase.rpc("galaxy_create_export_order", {
        payload: { template: templateId, filter, stickers, strip_size: stripSize, photo_count: photos.length },
      });
      if (error) throw error;
      const order = Array.isArray(data) ? data[0] : data;
      if (!order?.id || !order?.reference_code) throw new Error("Order pembayaran belum valid. Coba lagi.");
      buildTrakteerPaymentUrl(order.reference_code);
      setOrderId(order.id);
      setPaymentReference(order.reference_code);
      setPaymentStatus("waiting");
      setPaymentOpen(true);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Order pembayaran belum dapat dibuat.");
    }
  };
  useEffect(() => {
    const client = supabase;
    if (!paymentOpen || !orderId || !client) return;
    const poll = async () => {
      const { data } = await client.from("galaxy_export_orders").select("status").eq("id", orderId).maybeSingle();
      if (data?.status === "paid") {
        setPaymentStatus("paid");
        setPaymentOpen(false);
        notify("Pembayaran diterima. Gambar sedang disiapkan, lalu ketuk Simpan strip PNG.");
        void exportStrip();
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 4000);
    return () => window.clearInterval(timer);
  }, [paymentOpen, orderId]); // eslint-disable-line react-hooks/exhaustive-deps -- exportStrip is intentionally stable for this polling cycle.
  const ensureAnonymousSession = async () => {
    if (!supabase) throw new Error("Supabase belum dikonfigurasi.");
    const { data: existing } = await supabase.auth.getSession();
    if (existing.session) { setSessionReady(true); return; }
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
    setSessionReady(true);
  };
  const createLdrRoom = async () => {
    try {
      await ensureAnonymousSession();
      if (!supabase) return;
      const { data, error } = await supabase.rpc("galaxy_create_room", { member_limit: roomSize, chosen_strip_size: stripSize });
      if (error) throw error;
      const room = Array.isArray(data) ? data[0] : data;
      setRoomId(room?.id ?? "");
      setRoomCode(room?.code ?? "");
      notify(`Room Multiplayer dibuat: ${room?.code}. Kirim kode ini ke temanmu.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Room belum dapat dibuat.");
    }
  };
  const joinLdrRoom = async () => {
    const code = inviteCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6,12}$/.test(code)) {
      notify("Masukkan kode room 6–12 karakter.");
      return;
    }
    try {
      await ensureAnonymousSession();
      if (!supabase) return;
      const { data, error } = await supabase.rpc("galaxy_join_room", { invite_code: code, member_name: "Penjelajah" });
      if (error) throw error;
      const room = Array.isArray(data) ? data[0] : data;
      setRoomId(room?.id ?? "");
      setRoomCode(room?.code ?? code);
      notify(`Berhasil masuk room ${room?.code ?? code}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Tidak dapat masuk ke room.");
    }
  };
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const syncAccount = async () => {
      const { data } = await client.auth.getUser();
      const user = data.user;
      setAccountEmail(user && user.app_metadata?.provider !== "anonymous" ? user.email ?? null : null);
    };
    void syncAccount();
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setAccountEmail(user && user.app_metadata?.provider !== "anonymous" ? user.email ?? null : null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void ensureAnonymousSession().then(async () => { await supabase?.rpc("galaxy_purge_expired_rooms"); }).catch(() => undefined);
  }, []);
  useEffect(() => {
    const client = supabase;
    if (!roomId || !client) return;
    const loadRoomPhotos = async () => {
      const { data } = await client.from("galaxy_room_photos").select("user_id, photo_index, strip_slot, photo_data").eq("room_id", roomId).order("strip_slot");
      setSyncedPhotos(data ?? []);
    };
    void loadRoomPhotos();
    const channel = client.channel(`galaxy-room-${roomId}`).on("postgres_changes", { event: "*", schema: "public", table: "galaxy_room_photos", filter: `room_id=eq.${roomId}` }, () => void loadRoomPhotos()).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [roomId]);
  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), []);

  return <main className="galaxy-shell">
    <a className="skip-link" href="#studio">Lewati ke studio foto</a>
    <header className="galaxy-topbar"><a className="galaxy-brand" href="#studio" aria-label="Galaxy Photobooth beranda"><span aria-hidden="true" className="planet-mark" />GALAXY <small>PHOTOBOOTH</small></a><div className="top-actions"><span className="privacy-label"><i aria-hidden="true" /> {mode === "ldr" ? "Foto Multiplayer dibagi ke room aktif" : "Foto solo stay di device kamu"}</span><button className="account-button" onClick={() => setAccountOpen(true)}>{accountEmail ? "Kode redeem" : "Masuk / redeem"}</button><a className="donate-link" href={TRAKTEER_URL} target="_blank" rel="noreferrer">Dukung di Trakteer</a></div></header>
    <section className="galaxy-intro"><div><p className="kicker">PHOTOBOOTH ONLINE · INDONESIA</p><h1>Jepret dulu,<br /><em>masukin ke orbit.</em></h1></div><p>Foto dari kamera atau galeri, bebas. Pilih strip, tempel stiker, terus simpan buat nanti.</p></section>
    <section className="mode-choice" aria-label="Pilih mode photobooth"><button className={mode === "langsung" ? "active" : ""} onClick={() => setMode("langsung")}><span>SOLO / BARENG</span><b>Satu perangkat</b><small>Foto sendiri atau bersama teman di tempat yang sama.</small></button><button className={mode === "ldr" ? "active" : ""} onClick={() => setMode("ldr")}><span>MULTIPLAYER MODE</span><b>Jauh tetap satu frame</b><small>Buat room untuk 2–4 orang dan foto bersama dari tempat berbeda.</small></button>{mode === "ldr" && <div className="ldr-config"><span>Berapa orang?</span>{[2,3,4].map((count) => <button key={count} className={roomSize === count ? "active" : ""} onClick={() => setRoomSize(count)}>{count} orang</button>)}<button className="create-room" onClick={() => void createLdrRoom()}>{sessionReady ? "Buat room" : "Menyiapkan room"}</button>{roomCode && <strong className="room-code">Kode room: {roomCode}</strong>}<div className="join-room"><label htmlFor="invite-code">Sudah punya kode?</label><div><input id="invite-code" value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase().slice(0, 12))} placeholder="CONTOH: C12B94" maxLength={12} /><button onClick={() => void joinLdrRoom()}>Masuk</button></div></div></div>}</section>
    <section className="galaxy-studio" id="studio" aria-label="Studio Galaxy Photobooth">
      <section className="capture-console"><div className="console-head"><div><span className="module-label">01 · FOTO</span><h2>Ruang kamera</h2></div><span className="shot-count">{roomId ? completedPhotoCount : photos.length}/{totalSlots} FOTO</span></div><div className="mode-tabs"><button className={cameraOn ? "active" : ""} onClick={startCamera}>Kamera</button><button onClick={() => inputRef.current?.click()}>Upload</button><button onClick={useExamples}>Contoh</button></div><div className="camera-stage">{cameraOn && <video className={`galaxy-camera ${mirrorOn ? "mirrored" : ""}`} ref={videoRef} autoPlay playsInline muted />}<div aria-hidden="true" className="star-layer" /><span className="corner north-west" /><span className="corner north-east" /><span className="corner south-west" /><span className="corner south-east" />{!cameraOn && <div className="camera-empty"><span className="orbit-orb" aria-hidden="true" /><b>SIAP MELUNCUR?</b><p>Nyalakan kamera atau pilih foto dari galeri.</p></div>}<span className="camera-badge">{cameraOn ? "KAMERA AKTIF" : "MODE PRIVAT"}</span>{countdown !== null && <div className="countdown-orbit" aria-live="assertive">{countdown}</div>}</div><div className="capture-tools"><button onClick={() => setTimerSeconds((current) => current === 0 ? 3 : current === 3 ? 5 : 0)}>Timer: {timerSeconds === 0 ? "Off" : `${timerSeconds} dtk`}</button><button onClick={() => setMirrorOn((current) => !current)}>Mirror: {mirrorOn ? "Aktif" : "Off"}</button></div><div className="capture-main"><button className="clear-action" onClick={() => { setPhotos([]); notify("Semua foto dihapus."); }}>Bersihkan</button><input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={uploadPhotos} /><button className="upload-action" onClick={() => inputRef.current?.click()}>Upload foto</button><button className="snap-action" onClick={() => void triggerCapture()}>{countdown !== null ? `Siap… ${countdown}` : "Ambil foto"} <span aria-hidden="true" /></button></div><div className="frame-strip" aria-label="Slot foto yang akan dipakai">{slots.map((photo, index) => <button key={`${photo}-${index}`} className={`frame-slot ${photo ? "filled" : ""}`} onClick={() => photo && setPhotos((current) => current.filter((_, slotIndex) => slotIndex !== index))} aria-label={photo ? `Hapus foto ${index + 1}` : `Slot foto ${index + 1} kosong`}><span>{isImageSource(photo) ? <img src={photo} alt="" /> : photo ? `0${index + 1}` : `+ ${index + 1}`}</span></button>)}</div><p className="console-tip">Ketuk slot yang sudah terisi untuk menghapus dan foto ulang.</p>{roomId && <div className="ldr-live"><div><span>ROOM {roomCode}</span><b>{syncedPhotos.length} foto kebaca di orbit</b></div><div className="ldr-photo-grid">{syncedPhotos.length ? syncedPhotos.map((photo) => <img key={`${photo.user_id}-${photo.photo_index}`} src={photo.photo_data} alt="Foto teman di room" />) : <p>Belum ada foto masuk dari teman. Begitu dia jepret, muncul di sini.</p>}</div></div>}</section>
      <section className="strip-column" aria-label="Preview strip foto"><p className="module-label">PREVIEW LANGSUNG</p><GalaxyStrip photos={previewSlots} template={template} filter={filter} stickers={stickers} /><p>Ubah gaya di panel kanan. Foto asli akan terlihat di sini dan ikut masuk ke file PNG.</p></section>
      <section className="style-console"><div className="console-head"><div><span className="module-label">02 · GAYA STRIP</span><h2>Pilih semesta</h2></div><span className="style-count">{TEMPLATES.length} GAYA</span></div><div className="format-row"><span>Jumlah foto</span><div><button disabled={Boolean(roomId)} className={stripSize === "three" ? "active" : ""} onClick={() => { setStripSize("three"); setPhotos((current) => current.slice(0, 3)); }}>3 foto</button><button disabled={Boolean(roomId)} className={stripSize === "four" ? "active" : ""} onClick={() => setStripSize("four")}>4 foto</button></div></div><div className="template-grid">{TEMPLATES.map((item) => <button key={item.id} className={`template-card ${item.id === templateId ? "selected" : ""}`} onClick={() => setTemplateId(item.id)}><TemplateThumb template={item} /><span><b>{item.name}</b><small>{item.caption}</small></span></button>)}</div><div className="finish-row"><span>Tampilan foto</span><div>{FILTERS.map((item) => <button key={item.id} className={filter === item.id ? "active" : ""} onClick={() => setFilter(item.id)}><b>{item.name}</b><small>{item.vibe}</small></button>)}</div></div><div className="sticker-row"><span>Sticker kosmik <small>{STICKERS.length} pilihan</small></span><div className="sticker-groups">{STICKER_GROUPS.map((group) => <section key={group.label}><b>{group.label}</b><div>{group.items.map((sticker) => <button key={sticker} className={stickers.includes(sticker) ? "active" : ""} onClick={() => toggleSticker(sticker)} aria-label={`Tambah atau hapus stiker ${sticker}`}>{sticker}</button>)}</div></section>)}</div></div><div className="style-footer"><a href={TRAKTEER_URL} target="_blank" rel="noreferrer" className="support-card"><span aria-hidden="true" className="support-spark" /><span><b>Dukung Galaxy</b><small>Trakteer membantu fitur baru tetap hidup.</small></span><strong>↗</strong></a>{downloadReady(Boolean(downloadUrl), downloadUrl) ? <><a ref={downloadRef} className="download-action ready-download" href={downloadUrl} download="galaxy-photobooth-strip.png">Simpan strip PNG</a><a className="download-fallback" href={downloadUrl} target="_blank" rel="noreferrer">Di iPhone nggak tersimpan? Buka gambar, lalu tekan lama untuk Simpan.</a></> : <button className="download-action" disabled={!canExport || exporting} onClick={() => void openPayment()}>{canExport ? (exporting ? "Menyiapkan gambar…" : freeLabel ?? "Buka unduhan · Rp5.000") : `Isi ${totalSlots - completedPhotoCount} foto lagi${freeLabel ? ` · ${freeLabel}` : ""}`}</button>}</div></section>
    </section>
    <footer className="galaxy-footer"><span>GALAXY PHOTOBOOTH · DIBUAT UNTUK MOMEN KECIL</span><a href={TRAKTEER_URL} target="_blank" rel="noreferrer">Dukung pengembangan</a></footer>{paymentOpen && <div className="paywall" role="dialog" aria-modal="true" aria-labelledby="paywall-title"><div className="paywall-card"><button className="paywall-close" onClick={() => setPaymentOpen(false)} aria-label="Tutup pembayaran">×</button><p className="module-label">GALAXY EXPORT PASS</p><h2 id="paywall-title">Buka strip PNG<br />sebesar Rp5.000</h2><p>Kode transaksi dibawa otomatis lewat tautan Trakteer. Pilih 1 Cendol (Rp5.000) dan pastikan pesan berisi kode di bawah sebelum membayar. Kalau pesan kosong, jangan bayar. File terbuka setelah pembayaran terverifikasi.</p><div className="payment-reference">GALAXY-{paymentReference}</div><a href={buildTrakteerPaymentUrl(paymentReference)} target="_blank" rel="noreferrer" className="paywall-pay">Bayar di Trakteer <span aria-hidden="true">↗</span></a><p className="payment-wait">{paymentStatus === "paid" ? "Pembayaran diterima." : "Menunggu verifikasi pembayaran otomatis…"}</p></div></div>}<GalaxyAccount open={accountOpen} onClose={() => setAccountOpen(false)} onAuthChange={setAccountEmail} onRedeem={() => void refreshEntitlements()} />{toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
  </main>;
}

function GalaxyStrip({ photos, template, filter, stickers }: { photos: string[]; template: Template; filter: string; stickers: string[] }) { return <div className={`galaxy-strip strip-${template.id}`} style={{ "--strip-paper": template.paper, "--strip-ink": template.ink, "--strip-accent": template.accent } as CSSProperties}><div className="strip-heading"><span>GALAXY</span><small>BUKIT BINTANG · 2026</small></div>{photos.map((photo, index) => <div className={`strip-photo ${filter}`} key={`${photo}-${index}`}>{isImageSource(photo) ? <img src={photo} alt={`Preview foto ${index + 1}`} /> : <span>{photo ? `0${index + 1}` : "?"}</span>}</div>)}<div className="strip-stickers" aria-hidden="true">{stickers.map((sticker, index) => <i key={`${sticker}-${index}`}>{sticker}</i>)}</div><div className="preview-watermark" aria-hidden="true">GALAXY PREVIEW</div><div className="strip-footer">{template.name.toUpperCase()} · #SIMPANMOMEN</div></div>; }
function TemplateThumb({ template }: { template: Template }) { return <span className={`template-thumb thumb-${template.id}`} style={{ "--thumb-paper": template.paper, "--thumb-ink": template.ink, "--thumb-accent": template.accent } as CSSProperties}><i /><i /><i /><i /></span>; }
function pause(milliseconds: number) { return new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds)); }
function readFileAsDataUrl(file: File) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); }); }
function loadImage(source: string) { return new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = source; }); }
function canvasFilter(filter: FilterId) {
  const filters: Record<FilterId, string> = {
    natural: "none", "hd-glow": "brightness(1.14) contrast(1.08) saturate(1.12)", "soft-focus": "brightness(1.1) contrast(0.9) saturate(1.04) blur(0.45px)", "doll-glow": "brightness(1.16) contrast(0.91) saturate(1.27) sepia(0.08) hue-rotate(315deg)", "soft-pink": "sepia(0.12) saturate(1.22) brightness(1.08) hue-rotate(312deg)", milky: "brightness(1.14) contrast(0.88) saturate(0.83)", peach: "sepia(0.18) saturate(1.18) brightness(1.08) hue-rotate(340deg)", lavender: "sepia(0.12) saturate(1.12) brightness(1.04) hue-rotate(255deg)", berry: "contrast(1.14) saturate(1.36) hue-rotate(325deg)", coquette: "brightness(1.13) saturate(1.22) sepia(0.08) hue-rotate(310deg)", film: "sepia(0.28) contrast(1.08) brightness(0.96) saturate(0.82)", mono: "grayscale(1) contrast(1.14)",
  };
  return filters[filter];
}
function drawStripFrame(context: CanvasRenderingContext2D, template: Template, width: number, height: number) {
  const treatment = frameTreatment(template.id);
  context.fillStyle = template.ink;
  context.beginPath(); context.roundRect(38, 38, width - 76, height - 76, treatment.radius); context.fill();
  context.save();
  context.strokeStyle = template.accent;
  context.lineWidth = treatment.border === "ridge" ? 12 : 5;
  if (treatment.border === "dashed") context.setLineDash([16, 12]);
  if (treatment.border === "dotted") context.setLineDash([2, 13]);
  if (treatment.border === "gradient") {
    const gradient = context.createLinearGradient(40, 40, width - 40, height - 40);
    gradient.addColorStop(0, "#89F7FE"); gradient.addColorStop(.5, "#FBC2EB"); gradient.addColorStop(1, "#C2FFD8");
    context.strokeStyle = gradient;
  }
  context.beginPath(); context.roundRect(48, 48, width - 96, height - 96, treatment.radius); context.stroke();
  if (treatment.border === "double" || treatment.border === "solid") {
    context.lineWidth = 2; context.beginPath(); context.roundRect(57, 57, width - 114, height - 114, treatment.radius); context.stroke();
  }
  if (treatment.border === "cut-corner") {
    context.fillStyle = template.paper;
    for (const [x, y] of [[38, 38], [width - 38, 38], [38, height - 38], [width - 38, height - 38]]) {
      context.beginPath(); context.arc(x, y, 14, 0, Math.PI * 2); context.fill();
    }
  }
  context.restore();
}
function drawPhotoFrame(context: CanvasRenderingContext2D, template: Template, x: number, y: number, width: number, height: number) {
  context.save();
  context.strokeStyle = template.accent; context.lineWidth = 7;
  const treatment = frameTreatment(template.id);
  if (treatment.border === "dashed") context.setLineDash([18, 12]);
  if (treatment.border === "dotted") context.setLineDash([3, 10]);
  context.beginPath(); context.roundRect(x + 3, y + 3, width - 6, height - 6, treatment.radius); context.stroke();
  context.restore();
}
function drawContain(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) { const frame = fitInside(image.width, image.height, width, height); context.drawImage(image, x + frame.x, y + frame.y, frame.width, frame.height); }
