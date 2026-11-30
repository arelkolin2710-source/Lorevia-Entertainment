# Peta fitur -> kode (v11)
| Fitur | Berkas / fungsi | Blok rules |
|---|---|---|
| Navigasi menempel bawah | assets/css/theme.css (blok "V11 / F-NAV"), `renderView` di verse.js | - |
| Pembayaran QRIS Janapayment | api/pay-create.js, api/pay-webhook.js, `vsSubOpen` | V17 verseOrders (server saja) |
| Balas komentar | verse.js blok "F-BALAS": `vsComments`, `vsReplyTo`, `vsSendComment`, `vsCommentHtml` | F19 comments (parent, replyTo) |
| Kolaborasi artis | verse.js blok "F-KOLAB": `vstCollabHtml`, `vstCollabTog`, `vsCollabInbox`, `vsCollabAnswer`, `vsCollabTag` | V03 versePosts (collab) |
| Watermark info idol | verse.js blok "F-WM": `vsWmInfo`, `vsWmInfoDraw`, `vsWmDraw`, `vsDlPhoto`, `vsDlVideo` | - |
| Live idol | verse.js `vsLive*` | V18 verseLives, V19 verseLiveChat, V20 verseLiveSig |
| Create Studio / Reels | verse.js `vsStudioRender`, `vstPublish`, `vsReelsHtml` | V03 versePosts, V08 verseFanPosts |

## v14 (assets/js/pages/verse.js, cari tag [F-...])
- vsLike / vsLikedSet / vsLikeRefresh / vsHeartBurst — suka tersimpan di profil (`liked`), terdeteksi di HP/browser mana pun, bisa dibatalkan, tanpa alert gagal
- [F-REELS] vsReelsHtml, vsReelTab, vsReelDbl — Reels layar penuh ala TikTok (khusus video artis)
- vsWmEncode, vsDlVideo — watermark dipasang saat unggah, unduh video instan
- [F-WM] vsWmDraw, LV_LSC — watermark 2 banner putih (atas: logo komunitas × Lorevia + LSC; bawah: nama, grup, tanggal, produksi)
- [F-CHIP] vsMusicCard — musik berbentuk pil
- [F-PREF] vsPrefs, vsPrefSet, vsApplyPrefs — mode terang/gelap/ikut HP, warna aksen, efek suara, getar, dll
- [F-PENGATURAN] vsSettingsHtml; [F-USERNAME] vsUnameSheet/vsUnameSave; [F-CHECKIN] vsCheckIn; [F-MOOD] vsMoodSheet; [F-SIMPAN] vsSaveToggle, vsSavedSet; [F-BAGIKAN] vsSharePost; [F-HIASAN] vsDecoHtml
- CSS: blok "V14" di akhir assets/css/theme.css; dasbor admin hijau zaitun di blok ".adm"
