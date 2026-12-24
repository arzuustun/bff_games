# On İkiye Kala

Vite, React ve TypeScript ile yılbaşı parti oyunları.

```sh
npm install
npm run dev      # geliştirme
npm test         # kural testleri
npm run build    # dist klasörünü üretir
```

Yayına almak için `dist` klasörünü Netlify Drop'a sürükleyin.

Oda açmak tarayıcının şifreleme desteğini ister; bu yalnızca `localhost` ve `https` adreslerinde vardır.
`npm run dev` adresini telefondan `http://192.168...` ile açarsanız tek telefon modu çalışır, odalar çalışmaz.

## Nerede ne var?

- `src/data.ts`: kelimeler, konular, Yasak Kelime kartları
- `src/games/`: tek telefonlu oyunlar, her oyun bir dosya
- `src/online/engine.ts`: oda kuralları ve puanlama; React'ten ve ağdan bağımsız
- `src/online/room.ts`: bağlantı, davet linki, yeniden bağlanma
- `src/store.ts`: oyuncular, puanlar, ayarlar (Zustand)
- `src/ui.tsx`: ortak düğme, panel ve klavye bileşenleri
