// Vercel build'inde çalışır: migration'ları SADECE production deploy'unda uygular.
// Preview deploy'ları (PR'lar) aynı veritabanına bağlı olabileceği için atlanır;
// yoksa merge edilmemiş bir PR'ın migration'ı prod'a giderdi.
// Kural: migration'lar geriye uyumlu olmalı (kolon ekle, silme/yeniden adlandırma yok),
// çünkü uygulanırken eski kod birkaç saniye daha çalışıyor.
import { execSync } from "node:child_process";

const env = process.env.VERCEL_ENV;

if (env !== "production") {
  console.log(`[migrate] VERCEL_ENV=${env ?? "(yok)"} → migration atlandı`);
  process.exit(0);
}

console.log("[migrate] production → prisma migrate deploy");
execSync("npx prisma migrate deploy", { stdio: "inherit" });
