"use client";
/* eslint-disable @next/next/no-img-element */

import { type ChangeEvent, type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { canAdvance, isImageSource, stripSizeNumber, type StripSize } from "@/lib/strip";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { entitlementLabel, fitInside, frameTreatment, downloadReady, rotateDimensions, captureQuarterTurns, scaledPhotoSize, claimPreparedExport, safeErrorMessage, type Redemption } from "@/lib/booth-presentation";
import { buildTrakteerPaymentUrl, pendingOrderIsActive } from "@/lib/trakteer-checkout";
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
  const [paymentExpiresAt, setPaymentExpiresAt] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "waiting" | "paid">("idle");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [exportSnapshot, setExportSnapshot] = useState<{ photos: string[]; templateId: TemplateId; filter: FilterId; stickers: string[] } | null>(null);
  const [redemptions, setRedemptions] = useState<Redemption[]>([]);
  const [now, setNow] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [shutterFlash, setShutterFlash] = useState(false);
  const [exporting, setExporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  const preparedBlobRef = useRef<Blob | null>(null);
  const preparedSnapshotRef = useRef<{ photos: string[]; templateId: TemplateId; filter: FilterId; stickers: string[] } | null>(null);
  const paidHandledRef = useRef(false);
  const totalSlots = stripSize === "four" ? 4 : 3;
  const template = TEMPLATES.find((item) => item.id === templateId) ?? TEMPLATES[0];
  const slots = useMemo(() => Array.from({ length: totalSlots }, (_, index) => photos[index] ?? ""), [photos, totalSlots]);
  const previewSlots = useMemo(() => roomId ? Array.from({ length: totalSlots }, (_, index) => syncedPhotos.find((photo) => photo.strip_slot === index + 1)?.photo_data ?? "") : slots, [roomId, syncedPhotos, slots, totalSlots]);
  const canExport = canAdvance(roomId ? previewSlots : photos, stripSize) && previewSlots.every(isImageSource);
  const exportIsStale = Boolean(exportSnapshot && (exportSnapshot.templateId !== templateId || exportSnapshot.filter !== filter || exportSnapshot.stickers.join() !== stickers.join() || exportSnapshot.photos.length !== previewSlots.length || exportSnapshot.photos.some((photo, index) => photo !== previewSlots[index])));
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
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 1280 }, aspectRatio: { ideal: 3 / 4 } }, audio: false });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      setCameraOn(true);
      notify("Kamera siap. Ambil momenmu.");
    } catch { notify("Izin kamera belum diberikan. Kamu tetap bisa upload foto."); }
  };
  const captureShot = async () => {
    const video = videoRef.current;
    if (!video || !cameraOn || !video.videoWidth) {
      notify(cameraOn ? "Kamera masih memuat frame. Tunggu sebentar lalu coba lagi." : "Nyalakan kamera atau upload foto asli dulu.");
      return;
    }
    if (photos.filter(isImageSource).length >= totalSlots && !roomId) return;
    const screenAngle = screen.orientation?.angle ?? Number((window as Window & { orientation?: number }).orientation ?? 0);
    const turns = Math.abs(screenAngle) % 180 === 90 && video.videoWidth > video.videoHeight ? captureQuarterTurns(screenAngle) : 0;
    const canvas = orientedCanvas(video, video.videoWidth, video.videoHeight, turns, mirrorOn);
    const photo = compressCanvas(canvas, roomId ? 950000 : Infinity);
    if (!(await syncRoomPhoto(photo))) return;
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 260);
    const photoIndex = photos.filter(isImageSource).length + 1;
    setPhotos((current) => [...current.filter(isImageSource), photo]);
    notify(`Foto ${photoIndex} tersimpan.`);
  };
  const rotatePhoto = async (index: number) => {
    const source = photos[index];
    if (roomId || !isImageSource(source)) return;
    try {
      const image = await loadImage(source);
      const canvas = orientedCanvas(image, image.width, image.height, 1);
      const rotated = canvas.toDataURL("image/jpeg", 0.9);
      setPhotos((current) => current.map((photo, slot) => slot === index && photo === source ? rotated : photo));
      notify(`Foto ${index + 1} diputar. Preview dan PNG akan ikut berubah.`);
    } catch { notify("Foto belum bisa diputar. Coba ulangi."); }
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
    const files = Array.from(event.target.files ?? []).slice(0, roomId ? 1 : totalSlots - photos.filter(isImageSource).length);
    let selected: string[];
    try { selected = await Promise.all(files.map((file) => readPhonePhoto(file, Boolean(roomId)))); }
    catch { notify("Foto gagal dibaca. Coba JPEG/PNG atau ambil ulang lewat kamera."); event.target.value = ""; return; }
    if (!selected.length) return;
    const accepted: string[] = [];
    for (const photo of selected) {
      if (await syncRoomPhoto(photo)) accepted.push(photo);
    }
    if (accepted.length) setPhotos((current) => [...current.filter(isImageSource), ...accepted]);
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
  const useExamples = () => { if (roomId) { notify("Room Multiplayer hanya menerima foto asli."); return; } setPhotos(Array.from({ length: totalSlots }, (_, index) => `sample-${index + 1}`)); notify("Contoh tampilan dimuat. Ganti dengan foto asli untuk unduh."); };
  const prepareStrip = async (): Promise<Blob> => {
    if (!canExport) throw new Error("Lengkapi foto sebelum menyiapkan strip.");
    const canvas = document.createElement("canvas");
      const exportPhotoHeight = 420;
      const exportPhotoGap = 30;
      canvas.width = 900;
      canvas.height = 190 + totalSlots * (exportPhotoHeight + exportPhotoGap) + 110;
      const context = canvas.getContext("2d"); if (!context) throw new Error("Kanvas ekspor tidak tersedia.");
      context.fillStyle = template.paper; context.fillRect(0, 0, canvas.width, canvas.height);
      drawStripFrame(context, template, canvas.width, canvas.height);
      context.fillStyle = template.accent; context.font = "700 34px Arial"; context.fillText("GALAXY", 78, 98);
      context.fillStyle = template.paper; context.font = "18px Arial"; context.fillText("PHOTOBOOTH · INDONESIA", 78, 128);
      for (const [index, photo] of previewSlots.entries()) {
        const y = 165 + index * (exportPhotoHeight + exportPhotoGap);
        context.fillStyle = photo ? template.accent : "#48556D"; context.fillRect(78, y, 744, exportPhotoHeight);
        const image = await loadImage(photo);
        context.save();
        context.beginPath(); context.roundRect(78, y, 744, exportPhotoHeight, frameTreatment(template.id).radius); context.clip();
        context.filter = canvasFilter(filter);
        drawContain(context, image, 78, y, 744, exportPhotoHeight);
        context.restore();
        drawPhotoFrame(context, template, 78, y, 744, exportPhotoHeight);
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
    preparedSnapshotRef.current = { photos: [...previewSlots], templateId, filter, stickers: [...stickers] };
    return blob;
  };
  const publishStrip = (blob: Blob) => {
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    setDownloadUrl(URL.createObjectURL(blob));
    setExportSnapshot(preparedSnapshotRef.current);
    notify("Strip siap. Ketuk Simpan strip PNG di bawah untuk menyimpan file.");
    window.setTimeout(() => downloadRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };
  const exportStrip = async () => {
    if (!canExport || exporting) return;
    setExporting(true);
    try { publishStrip(await prepareStrip()); }
    catch (error) { notify(error instanceof Error ? error.message : "Gagal menyiapkan gambar. Coba lagi."); }
    finally { setExporting(false); }
  };
  useEffect(() => {
    if (paymentStatus === "paid" && canExport && !downloadUrl && !preparedBlobRef.current && !exporting) void exportStrip();
  }, [paymentStatus, canExport]); // eslint-disable-line react-hooks/exhaustive-deps -- resume a paid export after photos finish restoring.
  const clearPendingOrder = () => {
    setOrderId(""); setPaymentReference(""); setPaymentExpiresAt("");
    setPaymentStatus("idle"); setPaymentOpen(false);
    sessionStorage.removeItem("galaxy-pending-export-v1");
  };
  const openPayment = async () => {
    if (!canExport || exporting) return;
    if (paymentStatus === "paid") { if (preparedBlobRef.current) publishStrip(preparedBlobRef.current); else void exportStrip(); return; }
    if (orderId && paymentStatus === "waiting") {
      if (pendingOrderIsActive(paymentExpiresAt, now)) { setPaymentOpen(true); return; }
      clearPendingOrder();
    }
    setExporting(true);
    try {
      await ensureAnonymousSession();
      const client = supabase;
      if (!client) throw new Error("Supabase belum siap.");
      const claim = await claimPreparedExport(
        async () => { const blob = await prepareStrip(); preparedBlobRef.current = blob; return blob; },
        async () => {
          const { data, error } = await client.rpc("galaxy_claim_free_export");
          if (error) throw error;
          return data as { granted: boolean; benefit?: string; remaining?: number };
        },
        publishStrip,
      );
      if (claim?.granted) {
        notify(claim.benefit === "day_pass" ? "Free pass aktif. Strip siap disimpan." : `Satu jatah free kepakai. Sisa ${claim.remaining ?? 0}.`);
        void refreshEntitlements();
        return;
      }
      const { data, error } = await client.rpc("galaxy_create_export_order", {
        payload: { template: templateId, filter, stickers, strip_size: stripSize, photo_count: previewSlots.length },
      });
      if (error) throw error;
      const order = Array.isArray(data) ? data[0] : data;
      if (!order?.id || !order?.reference_code || !pendingOrderIsActive(order.expires_at, now)) throw new Error("Order pembayaran belum valid. Coba lagi.");
      buildTrakteerPaymentUrl(order.reference_code);
      try {
        sessionStorage.setItem("galaxy-pending-export-v1", JSON.stringify({ id: order.id, reference: order.reference_code, expiresAt: order.expires_at, photos: previewSlots, stripSize, templateId, filter, stickers }));
      } catch { throw new Error("Penyimpanan sementara HP penuh. Bebaskan ruang, lalu coba lagi sebelum membayar."); }
      setOrderId(order.id);
      paidHandledRef.current = false;
      setPaymentReference(order.reference_code);
      setPaymentExpiresAt(order.expires_at);
      setPaymentStatus("waiting");
      setPaymentOpen(true);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Order pembayaran belum dapat dibuat.");
    } finally { setExporting(false); }
  };
  useEffect(() => {
    const client = supabase;
    if (!orderId || !client || paymentStatus !== "waiting") return;
    const poll = async () => {
      const { data, error } = await client.from("galaxy_export_orders").select("status,expires_at").eq("id", orderId).maybeSingle();
      if (error) return;
      if (!data) { clearPendingOrder(); notify("Order tidak lagi bisa diakses dari akun ini. Jangan bayar lewat tautan lama."); return; }
      if (data.status === "paid" && !paidHandledRef.current) {
        paidHandledRef.current = true;
        setPaymentStatus("paid");
        setPaymentOpen(false);
        notify("Pembayaran diterima. Strip siap disimpan.");
        if (preparedBlobRef.current) publishStrip(preparedBlobRef.current);
        else notify("Pembayaran aman. Foto sedang dipulihkan untuk unduhan.");
      } else if (data.status !== "paid" && !pendingOrderIsActive(data.expires_at, Date.now())) {
        clearPendingOrder(); notify("Order kadaluarsa. Buat order baru sebelum membayar.");
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 4000);
    return () => window.clearInterval(timer);
  }, [orderId, paymentStatus]); // eslint-disable-line react-hooks/exhaustive-deps -- polling uses the order captured for this cycle.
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
      const { data, error } = await supabase.rpc("galaxy_create_room", { member_limit: roomSize, chosen_strip_size: stripSizeNumber(stripSize) });
      if (error) throw error;
      const room = Array.isArray(data) ? data[0] : data;
      setRoomId(room?.id ?? "");
      setRoomCode(room?.code ?? "");
      if (room?.id && room?.code) localStorage.setItem("galaxy-room-v1", JSON.stringify({ id: room.id, code: room.code }));
      notify(`Room Multiplayer dibuat: ${room?.code}. Kirim kode ini ke temanmu.`);
    } catch (error) {
      notify(safeErrorMessage(error, "Room belum dapat dibuat."));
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
      if (room?.strip_size === 3 || room?.strip_size === 4) setStripSize(room.strip_size === 3 ? "three" : "four");
      if (typeof room?.participant_limit === "number") setRoomSize(room.participant_limit);
      if (room?.id) localStorage.setItem("galaxy-room-v1", JSON.stringify({ id: room.id, code: room?.code ?? code }));
      notify(`Berhasil masuk room ${room?.code ?? code}.`);
    } catch (error) {
      notify(safeErrorMessage(error, "Tidak dapat masuk ke room."));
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
    void ensureAnonymousSession().then(async () => {
      const client = supabase;
      if (!client) return;
      await client.rpc("galaxy_purge_expired_rooms");
      try {
        const raw = localStorage.getItem("galaxy-room-v1");
        if (raw) {
          const saved = JSON.parse(raw) as { id?: string; code?: string };
          if (saved.id && /^[0-9a-f-]{36}$/i.test(saved.id)) {
            const { data: room, error: roomError } = await client.from("galaxy_rooms").select("id,code,strip_size,participant_limit,expires_at").eq("id", saved.id).maybeSingle();
            if (roomError) {
              notify("Room belum bisa dipulihkan. Coba muat ulang nanti.");
            } else if (room && new Date(room.expires_at).getTime() > Date.now()) {
              setRoomId(room.id); setRoomCode(room.code); setMode("ldr");
              setRoomSize(room.participant_limit); setStripSize(room.strip_size === 3 ? "three" : "four");
            } else localStorage.removeItem("galaxy-room-v1");
          } else localStorage.removeItem("galaxy-room-v1");
        }
        const pendingRaw = sessionStorage.getItem("galaxy-pending-export-v1");
        if (pendingRaw) {
          const pending = JSON.parse(pendingRaw) as { id?: string; reference?: string; photos?: string[]; stripSize?: StripSize; templateId?: string; filter?: string; stickers?: string[] };
          if (pending.id && /^[0-9a-f-]{36}$/i.test(pending.id) && pending.reference && /^[A-Z0-9]{8}$/.test(pending.reference)) {
            const { data: savedOrder, error: savedOrderError } = await client.from("galaxy_export_orders").select("status,expires_at,reference_code").eq("id", pending.id).maybeSingle();
            if (savedOrderError) { notify("Order belum bisa dipulihkan. Coba muat ulang sebelum membayar."); return; }
            if (!savedOrder || savedOrder.reference_code !== pending.reference || (savedOrder.status !== "paid" && !pendingOrderIsActive(savedOrder.expires_at, Date.now()))) {
              sessionStorage.removeItem("galaxy-pending-export-v1"); return;
            }
            if (Array.isArray(pending.photos) && pending.photos.every((photo) => typeof photo === "string" && photo.length < 2000000 && isImageSource(photo))) setPhotos(pending.photos.slice(0, 4));
            if (pending.stripSize === "three" || pending.stripSize === "four") setStripSize(pending.stripSize);
            const savedTemplate = TEMPLATES.find((entry) => entry.id === pending.templateId);
            if (savedTemplate) setTemplateId(savedTemplate.id);
            const savedFilter = FILTERS.find((entry) => entry.id === pending.filter);
            if (savedFilter) setFilter(savedFilter.id);
            if (Array.isArray(pending.stickers)) setStickers(pending.stickers.filter((sticker): sticker is string => typeof sticker === "string" && STICKERS.includes(sticker)).slice(0, 8));
            setOrderId(pending.id); setPaymentReference(pending.reference); setPaymentExpiresAt(savedOrder.expires_at); setPaymentStatus(savedOrder.status === "paid" ? "paid" : "waiting");
          } else sessionStorage.removeItem("galaxy-pending-export-v1");
        }
      } catch { localStorage.removeItem("galaxy-room-v1"); sessionStorage.removeItem("galaxy-pending-export-v1"); }
    }).catch(() => undefined);
  }, []);
  const retakeRoomPhoto = async (index?: number) => {
    if (!roomId || !supabase) return;
    const last = syncedPhotos.at(-1);
    if (!last || (index !== undefined && last.strip_slot !== index + 1)) { notify("Hanya foto terakhir di room yang bisa diulang."); return; }
    const { data, error } = await supabase.rpc("galaxy_delete_last_photo", { target_room_id: roomId });
    if (error) { notify(safeErrorMessage(error, "Foto room belum bisa diulang.")); return; }
    if (data) {
      setSyncedPhotos((current) => current.filter((photo) => photo.strip_slot !== last.strip_slot));
      setPhotos((current) => current.filter((photo) => photo !== last.photo_data));
      notify("Foto terakhir dihapus. Ambil ulang saat giliranmu.");
    }
  };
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
    <section className="mode-choice" aria-label="Pilih mode photobooth"><button className={mode === "langsung" ? "active" : ""} onClick={() => { setMode("langsung"); setRoomId(""); setRoomCode(""); setSyncedPhotos([]); localStorage.removeItem("galaxy-room-v1"); }}><span>SOLO / BARENG</span><b>Satu perangkat</b><small>Foto sendiri atau bersama teman di tempat yang sama.</small></button><button className={mode === "ldr" ? "active" : ""} onClick={() => setMode("ldr")}><span>MULTIPLAYER MODE</span><b>Jauh tetap satu frame</b><small>Buat room untuk 2–4 orang dan foto bersama dari tempat berbeda.</small></button>{mode === "ldr" && <div className="ldr-config"><span>Berapa orang?</span>{[2,3,4].map((count) => <button key={count} className={roomSize === count ? "active" : ""} onClick={() => setRoomSize(count)}>{count} orang</button>)}<button className="create-room" onClick={() => void createLdrRoom()}>{sessionReady ? "Buat room" : "Menyiapkan room"}</button>{roomCode && <strong className="room-code">Kode room: {roomCode}</strong>}<div className="join-room"><label htmlFor="invite-code">Sudah punya kode?</label><div><input id="invite-code" value={inviteCode} onChange={(event) => setInviteCode(event.target.value.toUpperCase().slice(0, 12))} placeholder="CONTOH: C12B94" maxLength={12} /><button onClick={() => void joinLdrRoom()}>Masuk</button></div></div></div>}</section>
    <section className="galaxy-studio" id="studio" aria-label="Studio Galaxy Photobooth">
      <section className="capture-console"><div className="console-head"><div><span className="module-label">01 · FOTO</span><h2>Ruang kamera</h2></div><span className="shot-count">{roomId ? completedPhotoCount : photos.length}/{totalSlots} FOTO</span></div><div className="mode-tabs"><button className={cameraOn ? "active" : ""} onClick={startCamera}>Kamera</button><button onClick={() => inputRef.current?.click()}>Upload</button><button onClick={useExamples}>Contoh</button></div><div className="camera-stage">{cameraOn && <video className={`galaxy-camera ${mirrorOn ? "mirrored" : ""}`} ref={videoRef} autoPlay playsInline muted />}<div aria-hidden="true" className="star-layer" /><span className="corner north-west" /><span className="corner north-east" /><span className="corner south-west" /><span className="corner south-east" />{!cameraOn && <div className="camera-empty"><span className="orbit-orb" aria-hidden="true" /><b>SIAP MELUNCUR?</b><p>Nyalakan kamera atau pilih foto dari galeri.</p></div>}<span className="camera-badge">{cameraOn ? "KAMERA AKTIF" : "MODE PRIVAT"}</span>{countdown !== null && <div className="countdown-orbit" aria-live="assertive">{countdown}</div>}{shutterFlash && <div className="camera-flash" aria-hidden="true" />}</div><div className="capture-tools"><button onClick={() => setTimerSeconds((current) => current === 0 ? 3 : current === 3 ? 5 : 0)}>Timer: {timerSeconds === 0 ? "Off" : `${timerSeconds} dtk`}</button><button onClick={() => setMirrorOn((current) => !current)}>Mirror: {mirrorOn ? "Aktif" : "Off"}</button></div><div className="capture-main"><button className="clear-action" onClick={() => { if (roomId) void retakeRoomPhoto(); else { setPhotos([]); notify("Semua foto dihapus."); } }}>{roomId ? "Ulang foto terakhir" : "Bersihkan"}</button><input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={uploadPhotos} /><button className="upload-action" onClick={() => inputRef.current?.click()}>Upload foto</button><button className="snap-action" onClick={() => void triggerCapture()}>{countdown !== null ? `Siap… ${countdown}` : "Ambil foto"} <span aria-hidden="true" /></button></div><div className="frame-strip" aria-label="Slot foto yang akan dipakai">{(roomId ? previewSlots : slots).map((photo, index) => <div className="frame-slot-group" key={index}><button className={`frame-slot ${photo ? "filled" : ""}`} onClick={() => { if (!photo) return; if (roomId) void retakeRoomPhoto(index); else setPhotos((current) => current.filter((_, slotIndex) => slotIndex !== index)); }} aria-label={photo ? `Hapus foto ${index + 1}` : `Slot foto ${index + 1} kosong`}><span>{isImageSource(photo) ? <img src={photo} alt="" /> : photo ? `0${index + 1}` : `+ ${index + 1}`}</span></button>{isImageSource(photo) && !roomId && <button className="rotate-slot" onClick={() => void rotatePhoto(index)} aria-label={`Putar foto ${index + 1} searah jarum jam`}>Putar ↻</button>}</div>)}</div><p className="console-tip">Ketuk slot yang sudah terisi untuk menghapus dan foto ulang.</p>{roomId && <div className="ldr-live"><div><span>ROOM {roomCode}</span><b>{syncedPhotos.length} foto kebaca di orbit</b></div><div className="ldr-photo-grid">{syncedPhotos.length ? syncedPhotos.map((photo) => <img key={`${photo.user_id}-${photo.photo_index}`} src={photo.photo_data} alt="Foto teman di room" />) : <p>Belum ada foto masuk dari teman. Begitu dia jepret, muncul di sini.</p>}</div></div>}</section>
      <section className="strip-column" aria-label="Preview strip foto"><p className="module-label">PREVIEW LANGSUNG</p><GalaxyStrip photos={previewSlots} template={template} filter={filter} stickers={stickers} /><p>Ubah gaya di panel kanan. Foto asli akan terlihat di sini dan ikut masuk ke file PNG.</p></section>
      <section className="style-console"><div className="console-head"><div><span className="module-label">02 · GAYA STRIP</span><h2>Pilih semesta</h2></div><span className="style-count">{TEMPLATES.length} GAYA</span></div><div className="format-row"><span>Jumlah foto</span><div><button disabled={Boolean(roomId)} className={stripSize === "three" ? "active" : ""} onClick={() => { setStripSize("three"); setPhotos((current) => current.slice(0, 3)); }}>3 foto</button><button disabled={Boolean(roomId)} className={stripSize === "four" ? "active" : ""} onClick={() => setStripSize("four")}>4 foto</button></div></div><div className="template-grid">{TEMPLATES.map((item) => <button key={item.id} className={`template-card ${item.id === templateId ? "selected" : ""}`} onClick={() => setTemplateId(item.id)}><TemplateThumb template={item} /><span><b>{item.name}</b><small>{item.caption}</small></span></button>)}</div><div className="finish-row"><span>Tampilan foto</span><div>{FILTERS.map((item) => <button key={item.id} className={filter === item.id ? "active" : ""} onClick={() => setFilter(item.id)}><b>{item.name}</b><small>{item.vibe}</small></button>)}</div></div><div className="sticker-row"><span>Sticker kosmik <small>{STICKERS.length} pilihan</small></span><div className="sticker-groups">{STICKER_GROUPS.map((group) => <section key={group.label}><b>{group.label}</b><div>{group.items.map((sticker) => <button key={sticker} className={stickers.includes(sticker) ? "active" : ""} onClick={() => toggleSticker(sticker)} aria-label={`Tambah atau hapus stiker ${sticker}`}>{sticker}</button>)}</div></section>)}</div></div><div className="style-footer"><a href={TRAKTEER_URL} target="_blank" rel="noreferrer" className="support-card"><span aria-hidden="true" className="support-spark" /><span><b>Dukung Galaxy</b><small>Donasi ini tidak membuka unduhan.</small></span><strong>↗</strong></a>{downloadReady(Boolean(downloadUrl), downloadUrl) ? <><a ref={downloadRef} className="download-action ready-download" href={downloadUrl} download="galaxy-photobooth-strip.png">Simpan strip PNG</a><a className="download-fallback" href={downloadUrl} target="_blank" rel="noreferrer">Di iPhone nggak tersimpan? Buka gambar, lalu tekan lama untuk Simpan.</a>{exportIsStale && <><p role="status">Foto/gaya berubah. File di atas masih versi sebelumnya.</p>{paymentStatus !== "paid" && <button className="download-action" disabled={!canExport || exporting} onClick={() => void openPayment()}>{exporting ? "Menyiapkan versi baru…" : freeLabel ? `Siapkan versi baru · ${freeLabel}` : "Versi baru: Rp5.000"}</button>}</>}</> : <button className="download-action" disabled={!canExport || exporting} onClick={() => void openPayment()}>{canExport ? (exporting ? "Menyiapkan gambar…" : freeLabel ?? (paymentStatus === "paid" ? "Pembayaran diterima · siapkan PNG" : paymentStatus === "waiting" ? "Cek pembayaran · Rp5.000" : "Buka unduhan · Rp5.000")) : (previewSlots.some((photo) => photo && !isImageSource(photo)) ? "Ganti contoh dengan foto asli" : `Isi ${totalSlots - completedPhotoCount} foto lagi${freeLabel ? ` · ${freeLabel}` : ""}`)}</button>}</div></section>
    </section>
    <footer className="galaxy-footer"><span>GALAXY PHOTOBOOTH · DIBUAT UNTUK MOMEN KECIL</span><a href={TRAKTEER_URL} target="_blank" rel="noreferrer">Dukung pengembangan</a></footer>{paymentOpen && <div className="paywall" role="dialog" aria-modal="true" aria-labelledby="paywall-title"><div className="paywall-card"><button className="paywall-close" onClick={() => setPaymentOpen(false)} aria-label="Tutup pembayaran">×</button><p className="module-label">GALAXY EXPORT PASS</p><h2 id="paywall-title">Buka strip PNG<br />Rp5.000</h2><p>Kode transaksi dibawa otomatis ke kolom pesan Trakteer. Tunggu modal pembayaran selesai dimuat, pilih 1 Cendol, lalu pastikan kolom Pesan berisi kode di bawah. Kalau kosong, jangan bayar. Unduhan aktif setelah webhook pembayaran cocok dengan order ini.</p><div className="payment-reference">GALAXY-{paymentReference}</div><a href={buildTrakteerPaymentUrl(paymentReference)} target="_blank" rel="noopener noreferrer" className="paywall-pay">Bayar di Trakteer · kode otomatis ↗</a><p className="payment-wait">{paymentStatus === "paid" ? "Pembayaran diterima." : "Menunggu verifikasi pembayaran otomatis…"}</p><button type="button" className="paywall-demo" onClick={() => { setPaymentOpen(false); setAccountOpen(true); }}>Punya kode redeem? Buka akun</button></div></div>}<GalaxyAccount open={accountOpen} onClose={() => setAccountOpen(false)} onAuthChange={setAccountEmail} onRedeem={() => void refreshEntitlements()} />{toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
  </main>;
}

function GalaxyStrip({ photos, template, filter, stickers }: { photos: string[]; template: Template; filter: string; stickers: string[] }) { return <div className={`galaxy-strip strip-${template.id}`} style={{ "--strip-paper": template.paper, "--strip-ink": template.ink, "--strip-accent": template.accent } as CSSProperties}><div className="strip-heading"><span>GALAXY</span><small>BUKIT BINTANG · 2026</small></div>{photos.map((photo, index) => <div className={`strip-photo ${filter}`} key={index}>{isImageSource(photo) ? <img src={photo} alt={`Preview foto ${index + 1}`} /> : <span>{photo ? `0${index + 1}` : "?"}</span>}</div>)}<div className="strip-stickers" aria-hidden="true">{stickers.map((sticker, index) => <i key={`${sticker}-${index}`}>{sticker}</i>)}</div><div className="preview-watermark" aria-hidden="true">GALAXY PREVIEW</div><div className="strip-footer">{template.name.toUpperCase()} · #SIMPANMOMEN</div></div>; }
function TemplateThumb({ template }: { template: Template }) { return <span className={`template-thumb thumb-${template.id}`} style={{ "--thumb-paper": template.paper, "--thumb-ink": template.ink, "--thumb-accent": template.accent } as CSSProperties}><i /><i /><i /><i /></span>; }
function pause(milliseconds: number) { return new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds)); }
async function readPhonePhoto(file: File, shared: boolean) {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const size = scaledPhotoSize(image.naturalWidth, image.naturalHeight, shared ? 1200 : 1600);
    const canvas = document.createElement("canvas"); canvas.width = size.width; canvas.height = size.height;
    const context = canvas.getContext("2d"); if (!context) throw new Error("Kanvas tidak tersedia.");
    context.drawImage(image, 0, 0, size.width, size.height);
    return compressCanvas(canvas, shared ? 950000 : Infinity);
  } finally { URL.revokeObjectURL(url); }
}
function compressCanvas(canvas: HTMLCanvasElement, maxChars: number) {
  let image = canvas.toDataURL("image/jpeg", 0.82);
  let quality = 0.72;
  while (image.length > maxChars && canvas.width > 400 && canvas.height > 400) {
    const smaller = document.createElement("canvas");
    smaller.width = Math.round(canvas.width * 0.8); smaller.height = Math.round(canvas.height * 0.8);
    smaller.getContext("2d")?.drawImage(canvas, 0, 0, smaller.width, smaller.height);
    canvas = smaller;
    image = canvas.toDataURL("image/jpeg", quality);
    quality = Math.max(0.5, quality - 0.08);
  }
  if (image.length > maxChars) throw new Error("Foto terlalu besar untuk room.");
  return image;
}
function loadImage(source: string) { return new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = source; }); }
function canvasFilter(filter: FilterId) {
  const filters: Record<FilterId, string> = {
    natural: "none", "hd-glow": "brightness(1.14) contrast(1.08) saturate(1.12)", "soft-focus": "brightness(1.1) contrast(0.9) saturate(1.04) blur(0.45px)", "doll-glow": "brightness(1.16) contrast(0.91) saturate(1.27) sepia(0.08) hue-rotate(315deg)", "soft-pink": "sepia(0.12) saturate(1.22) brightness(1.08) hue-rotate(312deg)", milky: "brightness(1.14) contrast(0.88) saturate(0.83)", peach: "sepia(0.18) saturate(1.18) brightness(1.08) hue-rotate(340deg)", lavender: "sepia(0.12) saturate(1.12) brightness(1.04) hue-rotate(255deg)", berry: "contrast(1.14) saturate(1.36) hue-rotate(325deg)", coquette: "brightness(1.13) saturate(1.22) sepia(0.08) hue-rotate(310deg)", film: "sepia(0.28) contrast(1.08) brightness(0.96) saturate(0.82)", mono: "grayscale(1) contrast(1.14)",
  };
  return filters[filter];
}
function orientedCanvas(source: CanvasImageSource, width: number, height: number, turns: number, mirror = false) {
  const canvas = document.createElement("canvas");
  const size = rotateDimensions(width, height, turns);
  canvas.width = size.width; canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Kanvas kamera tidak tersedia.");
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((turns * Math.PI) / 2);
  if (mirror) context.scale(-1, 1);
  context.drawImage(source, -width / 2, -height / 2, width, height);
  return canvas;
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
