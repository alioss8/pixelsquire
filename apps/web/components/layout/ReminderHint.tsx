"use client";

import { PushRegister } from "@/app/PushManager";
import { Card } from "@/components/ui/Card";

// Hatırlatma saati seçilmiş ama bu cihaz bildirim alamıyorsa sessiz kalma, nedenini söyle.
// Sadece görevler yüklendikten sonra, yani tarayıcıda render edilir.
export function ReminderHint() {
  const supported = "Notification" in window && "PushManager" in window;
  if (supported && Notification.permission === "granted") return null;

  const message = !supported
    ? "Bu tarayıcı bildirim gönderemiyor. iPhone'daysan önce Paylaş > Ana Ekrana Ekle yap, sonra uygulamayı oradan aç."
    : Notification.permission === "denied"
      ? "Bildirimler tarayıcıda kapalı. Hatırlatma gelmesi için tarayıcı ayarlarından izin ver."
      : "Hatırlatmaların gelmesi için bildirimleri aç.";

  return (
    <Card
      variant="glass"
      style={{ background: "var(--surface-glass-strong)", borderColor: "var(--accent-gold)", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}
    >
      <p style={{ margin: 0, fontSize: 13, flex: "1 1 200px" }}>{message}</p>
      {supported && Notification.permission === "default" && <PushRegister />}
    </Card>
  );
}
