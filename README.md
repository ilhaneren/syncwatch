# SyncWatch

Arkadaşlarınla aynı anda video izlemeni sağlayan tarayıcı uzantısı. YouTube, Netflix, Amazon Prime, Disney+ ve diğer video platformlarını destekler.

## Özellikler

- Oda oluştur ve arkadaşlarını davet et
- Oynat/duraklat/ileri sar hareketleri anlık senkronize olur
- YouTube, Netflix, Amazon Prime, Disney+ desteği
- Sohbet paneli
- WebRTC üzerinden P2P bağlantı (düşük gecikme)

## Teknolojiler

- **Manifest V3** tarayıcı uzantısı (Chrome/Edge)
- **Socket.IO** — sinyal sunucusu
- **PeerJS / WebRTC** — eşten eşe bağlantı
- **Node.js** — sunucu tarafı

## Kurulum

### Sunucu

Sinyal sunucusu bu repoda yer almaz. Uzantı, `extension/shared/constants.js` içindeki `SERVER_URL` adresine bağlanır (geliştirme için varsayılan: `http://localhost:3001`). Kendi Socket.IO sinyal sunucunu bu portta çalıştırıp adresi buradan yapılandırabilirsin.

### Uzantı

1. Chrome'da `chrome://extensions/` aç
2. "Geliştirici modu"nu aç
3. "Paketlenmemiş öğe yükle" ile `extension/` klasörünü seç

## Kullanım

1. Uzantı simgesine tıkla
2. "Oda Oluştur" ile yeni oda aç veya mevcut oda kodunu gir
3. Arkadaşına oda kodunu gönder
4. İzlemeye başla — hareketler otomatik senkronize olur
