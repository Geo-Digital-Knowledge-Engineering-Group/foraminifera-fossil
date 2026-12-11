# GeoKnow v33 — Gönderim Kontrol Raporu (Foraminifer_v33_submission)

**Tarih:** 11 Aralık 2026  
**Kaynak:** `Foraminifer_v32_revised_with_VV.docx`. Bu dosya değiştirilmedi; v33 yeni bir dosya olarak üretildi.  
**Depo durumu:** `datkanber/foraminifera-fossil` @ `00be0a7` (main)

## 1. Özet durum

| Kontrol | Sonuç |
|---|---|
| PDF sayfa sayısı | **20 / 20.** LibreOffice 7 ile ölçüldü, son sayfada kaynakça [57]–[64] ve biyografi var (dengeli bitiş). Bu ortamda Word COM yok; Word'de bir kez dışa aktarıp sayfa sayısını teyit edin. |
| Özet kelime sayısı | **250** (≤ 250) |
| Şablon | Yazı tipi, punto, satır aralığı ve kenar boşlukları **değiştirilmedi**. 123 metin/hücre düzenlemesi mevcut çalıştırmaların (run) biçimi korunarak yapıldı. OOXML/XSD doğrulaması geçti. |
| Tablo I–XIV, Şekil 1–3, Denklem (1)–(8), Ek S1–S12, Kaynakça [1]–[64] | Hepsi metinde atıflı; eksik kaynak yok, kaynakların ilk atıf sırası doğru. Tablo X'un Tablo VII'den önce anılması v32'den kalan bir durum; değiştirilmedi. |
| `[TBD]`, `FIXME`, `TODO` | 0 |
| Eski v32 rakamları | Kalanların hepsi açık "v32 → v33" karşılaştırması ya da tarihsel bilgi (aşağıda §6) |
| Gizli bilgi | Makalede, S9/S11/S12 paketlerinde ve günlüklerde Neo4j parolası, URI kimlik bilgisi veya API anahtarı yok. S9'da yalnızca ortam değişkeni adları ile yerel `bolt://127.0.0.1` test veritabanının varsayılan `v33-local-test` parolası geçiyor (üretim değil). |

## 2. Canlı ön koşullar (Adım 0)

- `/api/health` (16:52 ve 17:04 UTC): `status: ok`, `tag: v33`, `api.dataSha256 = graph.dataSha256 = 2263a8a6…c999`.
- Önceki `version_mismatch` durumunun nedeni: Neo4j `Release` düğümü Windows CRLF kopyasından yazılmıştı. Depodaki JSON'ların CRLF özeti tam olarak `c99ecad0…`, LF özeti tam olarak `2263a8a6…`. Bu, `00be0a7` + `sync-release-node.js` ile giderildi.
- Ana dosyaların SHA-256 özeti tarayıcıda, GitHub `00be0a7` ham dosyalarından yeniden hesaplandı ve `2263a8a6` çıktı.
- **Commit notu:** API süreci `62a96b1`, `Release` düğümü `00be0a7` bildiriyor. İkisi arasındaki tek fark `releaseInfo.js` LF normalleştirmesi, bir test ve sync betiği; veri özeti aynı. İsterseniz Render'ı `00be0a7` ile yeniden dağıtıp iki commit'i eşitleyin.
- Yerel testler (`00be0a7`): `npm --prefix api test` **94/94**, `python -m unittest … test_revision.py` **7/7 (0 atlanan)**, `client/scripts/check-syntax.cjs` **geçti**.

## 3. Canlı v33 kara kutu sonuçları (Adım 1)

**Harness 1:** 568 istek, 16:55–17:04 UTC. Çıktı: `eval/results/v33/api_crawl_v33_live.json`.

| Test | Sonuç |
|---|---|
| Karar ağacı taraması | **78/78** soru (AGG_Q3C dahil), **75/75** cins (Ammodiscus, Glomospira dahil), 173 kenar, 0 hata |
| AGG_Q2A | "Tubular and coiled" → AGG_Q3C, "Elongated tubular and uncoiled" → AGG_Q3B; eski `answerValue: "TUBULAR"` → **HTTP 409** |
| Nötr durumlar | NOT_OBSERVABLE + UNCERTAIN × (78 soru + START) = **158/158** HTTP 200 nötr sonuç |
| N06–N15 | **Hepsi geçti.** N07–N12 ve N15 HTTP 400 JSON döndü (`field` ile); N14 iki biçimde de 75 aktif / 0 elenmiş |
| `probe_A2` | **75/75** canlı = v33 kehaneti (imza SHA-256 eşitliği) |
| 70 tekrar (Senaryo A) | 1 farklı gövde (deterministik); medyan **752 ms** (598–1006), tarayıcıdan ölçüldü; Ammodiscus 19, CONFIRMED_GENUS, 18 elenmiş |
| WoRMS (`/api/taxa/profile`, 75 cins) | **70 kabul** (Idalina 520932 dahil), **3 kabul edilmemiş** (Planocamerinoides ve Palaeonummulites → Nummulites 520941; Nummulitoides → Ranikothalia 721537), **2 kayıt yok** (Chordoperculinoides, Pyrgoina). Satırlar `v33_worms_verification.json` ile birebir aynı. |

**Harness 2 (S12-v33):** 1.057 istek, 17:18–17:22 UTC. Çıktılar: `S12_GeoKnow_blackbox_v33.zip` ve `eval/results/v33/s12_live_v33/`.

- Orijinal S12 paketi (tohumlu üretici) bulunamadı. Sizin kararınızla üretici VIII-H tanımından **yeniden kuruldu** ve makalede yeni bir protokol olarak raporlandı.
- Üretilen kümelerin SHA-256 özeti Node'da ve tarayıcıda aynı çıktı.
- **Canlı = kehanet: 1.057/1.057** (22/22 blok).

| Tablo XIV satırı | Served (pre-repair) | **Served (live v33)** |
|---|---|---|
| Canlı = kehanet | 100% (1.138) | **100%†** (1.057) |
| İdeal profil: tek başına 1. | 49.3% | **85.3%** |
| İdeal profil: ilk üçte | 80.0% | **100%** |
| Kendi ideal profiliyle elenen | 9 | **0** |
| Karşılanamaz cins tanımı | 11 | **0** |
| %25 maskeli: ilk üç / yanlış CONF. | 84.9 / 12.9% | **97.3 / 3.6%** |
| %50 maskeli: ilk üç / yanlış CONF. | 88.9 / 7.6% | **96.9 / 1.8%** |
| %75 maskeli: ilk üç / INDET. | 84.0 / 98.7% | **94.2 / 96.9%** |
| Zorunlu ihlal cinsi eler | 100% | **100%** (74/74) |
| Yanlış kavkı bileşimi: CONF. | 20.0% | **21.3%** (16/75) |

Maskeli satırlar yeni tohumla üretildi; önceki sütunla tasarım olarak karşılaştırılabilir, küme küme değil. Bu hem metinde hem dipnotta belirtiliyor. Yanlış kavkı bileşimindeki %21.3 sınırı metinde açıkça korunuyor.

**Ham yanıtlar:** `S12_v33_live_raw_responses.json` (30.057.810 bayt, SHA-256 `f777241870eb78ec05374ddd4393a688bdf79d88e9bf44e97dd179ef529fb1d1`) Chrome'dan İndirilenler klasörünüze indirildi. Dosyayı S12 paketine ekleyip `SHA256SUMS.txt`'i yeniden üretin; bunun için buraya yüklemeniz yeterli.

## 4. Şekil 3 (Adım 2)

- Dört panel tek canlı oturumdan geliyor: `capture_v33_app.cjs --mode live --scale 2`, 17:02 UTC. `browser_verification_live.json`: `passed: true`, 0 sayfa hatası.
- Her panelin altbilgisinde **`GeoKnow v33 · 2263a8a6`** görünüyor; örtüşme veya "(version mismatch)" ibaresi yok.
- Panel içerikleri:
  - (a) ekmek kırıntısında "Elongated tubular and uncoiled", [M]/[D]/[S]/[C] kartları
  - (b) AphiaID 112315, accepted, Astrorhizida, Rhabdamminidae
  - (c) Ammodiscus 19, CONFIRMED_GENUS, ayrı Not Observable / Uncertain düğmeleri, yükleme iskeleti yok
  - (d) 18 elenen cins ve sorumlu kurallar
- Bileşik görsel: `Figure_3_v33_composite.{png,pdf}`, 6.9 × 6.66 inç, 450 dpi (makalede mevcut Şekil 3 genişliği 6.9 inç korundu).
- **Yöntem:** Her panel, ekran görüntüsünden alınmış tek bir dikdörtgen kırpım ve aynı görüntünün altbilgisindeki sürüm etiketinin kırpımından oluşuyor (ince bir çizgiyle ayrılmış). Tek ölçek, 2×2 yerleşim. Piksel düzenlemesi yok. Kırpma koordinatları ve kaynak SHA-256'ları `Figure_3_v33_composite_receipt.json` içinde. Bu düzen başlıkta açıkça belirtiliyor.

## 5. Ek paketler

- **S9 (`S9_revision_v33.zip`):** Depodaki `revision_v33/SHA256SUMS.txt` Windows CRLF baytlarıyla hesaplanmış; GitHub/LF kopyalarında 94/129 dosya doğrulamadan geçmiyor. Pakette LF (git kanonik) baytlarıyla yeniden üretilmiş `SHA256SUMS.txt` var: **129/129 OK**. Eski dosya `SHA256SUMS_committed_CRLF.txt` adıyla izlenebilirlik için duruyor. **Öneri:** Bu `SHA256SUMS.txt`'i depoya commit edin ve `.gitattributes` ekleyin (`* text=auto eol=lf`, `*.png binary`).
- **S11 (`Supplementary_S11_v33.docx/.pdf`, 6 sayfa):** Orijinal S11 belgesi bulunamadığı için yeniden oluşturuldu. İçerik:
  - Görüntü katmanı (yapılandırma, istem, şema, doğrulama, örnek çalıştırma, Fig. S11-1)
  - Tablo S11-1 (ablasyonlar), S11-2 (33 yapılandırma), S11-3 (150 panel); hepsi v33 CSV'lerinden
  - Fig. S11-2–S11-4 (v33 grafikleri)

  Sizdeki orijinal S11 bulunursa metin akışını onunla karşılaştırın.
- **S12 (`S12_GeoKnow_blackbox_v33.zip`):** README, iki tarayıcı harness kaynağı, üretici, Node kehanet betikleri, kehanet çıktıları, canlı özetler ve `SHA256SUMS.txt` (10/10 OK).
- **S10:** Dokunulmadı. V29 protokol kilidi ve "yeni çalışma ayrı ön-kilit gerektirir" ifadesi korundu.

## 6. Eski → yeni sayı doğrulama tablosu (makale)

| Yer | v32 | v33 | Kaynak |
|---|---|---|---|
| Özet MC A0 top-1/top-3 | 58.08 / 72.71% | **57.81 / 72.51%** | Table_XIII_Monte_Carlo.csv |
| Özet MC B1 | 10.19 / 27.86% | **10.16 / 27.79%** | aynı |
| Özet / VIII-F / X: VLM | 3.33 / 12.33% | **5.00 / 13.00%** | Table_XVI_Panel_Results.csv |
| VIII-F 95% CI | 1.06–5.95 / 7.12–17.98 | **2.31–7.95 / 7.51–18.74** | aynı |
| VIII-F en yüksek Acc@1 | 5.1% | **6.8% (porselen 6.76%)** | aynı |
| VIII-F CONFIRMED (doğru) | 80 (2) | **71 (2)** | V33_NUMERICAL_SUMMARY.json |
| VIII-F/C temiz %5 gürültü | 80.0% | **79.4%** | Table XIII |
| Özet / VIII-G / X: yayımlanmış tanımlar | 0 / 50% | **30.00 / 50.00%**, 0 yanlış onay, %60 kapsama | literature_benchmark_results.json |
| IV kurallar | 494 (69.8%), 204, 214 | **493 (69.6%), 205, 215** | knowledge_base_inventory.json |
| IV eşlemeler | 540/527; 363/155/22 | **539/526; 363/154/22** | aynı |
| Tablo IV D puanlanan / toplam | 98 / 494 | **97 / 493** | Table_IV_Rule_Inventory.csv |
| Denetim (a–i) | 0,0,4,0,20,2,0,0,0 | **0,0,4,0,20,3,0,0,0** (Borelis eklendi) | audit_v33.txt |
| Tanısal kuralı olmayan cinsler | 2 | **3** (Alveolina, Borelis, Psammosphaera) | aynı |
| Tablo VII RDF / mantıksal (T/R/A) | 9741 / 7098 (77/4/7017) | **9738 / 7095 (77/4/7014)**; dipnot: 9340 aksiyom, 1736 OPA, 4203 DPA | Table_VII_Ontology_Metrics.json |
| Tablo XII Porselen / Toplam top-3 | 34 / 79 | **33 / 78** | Table_XII_Internal_Consistency.csv |
| VIII-B kesirli Acc@3 | 58.45% | **57.48%** (Acc@1 34.16% ve 19/27 değişmedi) | V33_NUMERICAL_SUMMARY.json |
| VIII-B / KVE API testleri | 55 | **94** | `npm test` @ 00be0a7 |
| VIII-C gerçekleşen maske / gürültü | 7.5/32.0/54.6%; 4.6–5.0% | **7.5/32.1/54.8%; 4.6–5.1%** | Table XIII CSV |
| VIII-C A0−B1 avantajı | 60.2/47.9/28.2 pp | **59.9/47.6/28.0 pp** | aynı |
| Tablo XIII (30 hücre + 5 CI) | v32 | **v33**, CSV'den 0.1'e yuvarlandı (ROUND_HALF_UP) | aynı |
| VIII-D A1 Acc@3 düşüşü | 58.4→13.5% | **57.5→13.5%** | Table_XIV_Ablations.csv |
| VIII-D panel aralığı | 3.3–4.1 / 10.6–12.3% | **3.3–5.7 / 10.6–13.0%** | aynı |
| VIII-E panel Acc@1 aralığı | 3.3–5.4% | **4.7–5.6%** (yol RBO alt sınırı 0.9333 > 0.93) | Table_XV_All_33_Configurations.csv |
| IX WoRMS | 42/33 (9 Kasım) | **70/3/2** canlı servis üzerinden (11 Aralık) | canlı harness |

**Tarihsel olarak bilinçli bırakılan "v32" ve eski sayılar:**
- "v32 → v33" karşılaştırmaları: Acc@3 58.45→57.48; denetim (v32) satırı; "up to release v32"
- "The v32 repair did not add…"
- "214 non-scoring rules of release v32" (Borelis D1 için ek açıklamayla)
- Tablo XIV'teki pre-repair sütunu ve "the v32 files in only 11"

## 7. Yazar onayı gereken açık konular

1. **`Borelis_D1` küratörlük kararı** (`independent_expert_validated: false`): yazar ve alan uzmanı imzası gerekiyor. Makale bu kararı "onay bekleyen kayıtlı küratörlük" olarak sunuyor ve yayımlanmış tanımlardaki kazancın kanıt sayılmaması gerektiğini açıkça söylüyor; çünkü teşhis aynı beş tanım üzerinde yapıldı.
2. **Canlı Neo4j parolasının gönderim öncesi yenilenmesi.**
3. `WhatsApp Image 2026-12-08 at 11.48.*.jpeg` dosyaları (12 adet) `00be0a7`'de hâlâ depo kökünde. Kaldırma commit'i gerekiyor.
4. `revision_v33/SHA256SUMS.txt` (LF) ve `.gitattributes` commit'i (§5).
5. `S12_v33_live_raw_responses.json` dosyasının S12 paketine eklenmesi (§3).
6. Teşekkür bölümündeki yapay zekâ beyanı: Claude'un v33 rolleri eklendi (v33 entegrasyonu, tarayıcı üzerinden canlı yeniden test, Şekil 3 bileşimi). v33 kod değişikliklerinde (fix/v33-blackbox) hangi araçların kullanıldığını bilmiyorum; gerekiyorsa cümleyi tamamlayın.
7. Word'de son sayfa kontrolü (§1).
8. **Gönderim dosyasından kaldırılan 15 iç çalışma yorumu.** Bu yorumlar `_with_VV` kaynağından gelen Türkçe notlardı ("Claude (v32 integration)", "hakem revizyonu"). Hâlâ yazar kararı bekleyenler:
   - (a) *R. sindensis*: [6]'daki R. polatliensis / R. soldadensis tanım çelişkisi.
   - (b) IX'teki "online Treatise on Invertebrate Paleontology" ve "Paleobiology Database, taxon no. 1662" anılıyor ama kaynakçada karşılıkları yok; IV-B'deki iki yeni D kuralının (Miliola, Asterocyclina) Treatise kaynağı da kaynakçada değil.
   - (c) Ön-onarım VLM değerleri (%4.9 / %20.1): normalizasyonu doğrulanamamıştı; v33 metninde artık yer almıyor.
   - (d) Yapay zekâ beyanı (madde 6).

   Şekil 3 (a)–(b) panellerinin eski sürümden olması ve Borelis yorumları v33'te çözüldü. Yorumlu kaynak `_with_VV` sizde duruyor.
9. **Zenodo DOI** (`10.5281/zenodo.24311579`, Kod ve Veri Erişilebilirliği bölümüne eklendi).
   - Kayıt yayımlanmış durumda (17 Kasım 2026) ve `v32` etiketini (commit `1cd3126`) arşivliyor. Bu etiketteki ana dosyalar, makalenin v32 anlık görüntüsüyle (`revision_v32/release_snapshot/api/data`) dosya dosya aynı.
   - Sonuçlar v33 üzerinde hesaplandı (`00be0a7`). **Öneri:** `v33` etiketiyle bir GitHub sürümü yayımlayın; Zenodo aynı kayıt altında yeni bir sürüm ve DOI üretir. O DOI geldiğinde metindeki DOI'yi onunla değiştirin.
   - Zenodo kaydında yaratıcılar "Burak1 (Esogu)" ve "Medine Çakan" görünüyor; makalenin tek yazarı Kübra Yayan.
   - Kaydın lisansı CC BY 4.0; makale ise kod için MIT, ontoloji ve veri için CC BY 4.0 diyor.
   - Bu iki meta veri tutarsızlığını `.zenodo.json` / `CITATION.cff` dosyasından ya da Zenodo düzenleme ekranından giderin.
10. Küçük yazılım notu: WoRMS yanıtında Pyrgoina `availability.worms = "not_found"`, Chordoperculinoides ise `taxonomy = null` ile birlikte `"live"` dönüyor. Bayrak tutarsız; makaledeki sayıyı etkilemiyor.

## 8. Teslim dosyaları ve SHA-256

| Dosya | SHA-256 |
|---|---|
| Foraminifer_v33_submission.docx | e0c7a4709550651abf737d8d7a9032e950da8b8e0063c8b74ecd592018708125 |
| Foraminifer_v33_submission.pdf | d323a9bccc3f01af5fab6c5a61b5a37dc7497c291111d8ea6d774c3e0cad6c04 |
| Supplementary_S11_v33.docx | 1f4f4de09f339f7c78c6b089bcec9539b0d5ec78d22d2a5942f51b98546c8976 |
| Supplementary_S11_v33.pdf | cff2dac3cac4fd43b1039627320112f26a1f8a852a36cf30fb14cf38ec9a974f |
| S9_revision_v33.zip | 80b20f5bcfe8870bbfde2c1a911704ffef31c00619e140f98900b3d79d741729 |
| S12_GeoKnow_blackbox_v33.zip | cf77777f36b1a90742e8e87de5193d3ae27c8b15e708b337081e800776efa90e |
| Figure_3_v33_composite.png | 2e21b82fe906c82f535a766eee25ce9e3d45b880a7382dadb5555d05c94904a1 |
| Figure_3_v33_composite.pdf | fa9e6358e04306843336c6c42d20a592b40f2942114f484229dde475e4ec53dc |
| eval/results/v33/api_crawl_v33_live.json | 0c221539a507c9e82fc73dceaad0574d9dc796b21e1e13c1fc3da9749792bca6 |
