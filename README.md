# On İkiye Kala

Vite, React ve TypeScript ile yılbaşı parti oyunları.

```sh
npm install
npm run dev      # geliştirme
npm test         # kural testleri
npm run build    # dist klasörünü üretir
```

## Cloudflare'de yayın (ücretsiz plan)

Cloudflare panelinde **Workers & Pages > Create > Import a repository** ile bu repoyu bağlayın.
Build komutu `npm run build`, deploy komutu `npx wrangler deploy`; kalan ayarlar `wrangler.jsonc` dosyasında.
AI hakem Workers AI kullanır, API anahtarı gerekmez. Parti şifresi için Worker ayarlarına `AI_CODE` adlı bir **Secret** ekleyin.
`AI_IMAGE_LIMIT` (varsayılan 100) ve `AI_TEXT_LIMIT` (varsayılan 200) burada günlük sınırdır.

## Netlify'da yayın

Netlify'a GitHub reposundan bağlayın; ayarlar `netlify.toml` dosyasında. AI hakem sunucu fonksiyonu kullandığı için
`dist` klasörünü elle sürüklerseniz çalışmaz, oyun oylamayla biter.

## AI hakem

20 Dolar Challenge sonunda listeleri resme çevirir ve kazananı seçer. Netlify'da AI Gateway, Cloudflare'de Workers AI kullanır; API anahtarı gerekmez.
`npm run dev` ile çalışmaz; yerelde denemek için `npx netlify dev` kullanın.

Netlify'da isteğe bağlı ortam değişkenleri:

- `AI_CODE`: parti şifresi. Tanımlarsanız şifreyi bilmeyenler AI kullanamaz.
- `AI_IMAGE_LIMIT`: ayda en fazla görsel, varsayılan 25. Bir görsel yaklaşık 6 Netlify kredisi.
- `AI_TEXT_LIMIT`: ayda en fazla karar ve konu, varsayılan 200.

Oda açmak tarayıcının şifreleme desteğini ister; bu yalnızca `localhost` ve `https` adreslerinde vardır.
`npm run dev` adresini telefondan `http://192.168...` ile açarsanız tek telefon modu çalışır, odalar çalışmaz.

## Nerede ne var?

- `src/topics.ts`: 20 Dolar Challenge konuları
- `src/data.ts`: kelimeler, Bomba konuları, Yasak Kelime kartları
- `netlify/functions/`, `cloudflare/`: AI hakem ve görseller (ortak kurallar `server/`)
- `src/games/`: tek telefonlu oyunlar, her oyun bir dosya
- `src/online/engine.ts`: oda kuralları ve puanlama; React'ten ve ağdan bağımsız
- `src/online/room.ts`: bağlantı, davet linki, yeniden bağlanma
- `src/store.ts`: oyuncular, puanlar, ayarlar (Zustand)
- `src/ui.tsx`: ortak düğme, panel ve klavye bileşenleri
