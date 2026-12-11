# GeoKnow v33: depo güncellemesi ve Zenodo v33 sürümü

Bu paketteki dosyalar, deponun kök klasörüne göre yerleştirilmiş durumda. Bu oturumda `00be0a7` üzerinde denendi:

- 18 dosya eklendi (bu talimat dahil), 12 WhatsApp görüntüsü silindi, 1 dosya (S9 `SHA256SUMS.txt`) güncellendi.
- `git add --renormalize .` başka hiçbir dosyayı değiştirmedi.
- S9 sağlama listesi 129/129 doğrulandı.
- `api/data` özeti değişmedi (`2263a8a6…`), yani canlı sistemin `/api/health` durumu etkilenmez.

## Paket içeriği

| Yol | Ne işe yarar |
|---|---|
| `.gitattributes` | Kaynak ve veri dosyaları her işletim sisteminde LF olur (CRLF/SHA sorunu tekrar yaşanmaz). Sağlama listeli klasörler bayt bayt korunur. |
| `.zenodo.json` | Zenodo'nun v33 sürümünde kullanacağı meta veri: yaratıcılar (Yayan, Kanber), MIT lisansı, sürüm `v33`, v32 DOI'siyle ilişki |
| `client/src/assets/scs/revision_v33/SHA256SUMS.txt` | LF baytlarıyla yeniden hesaplanmış S9 listesi (129/129) |
| `eval/results/v33/api_crawl_v33_live.json` | Canlı tarama: 78/78, 75/75, 158/158, N06–N15, probe_A2 75/75, 70 tekrar, WoRMS 70/3/2 |
| `eval/results/v33/s12_live_v33/*` | S12-v33 özeti ve çevrimdışı kehanet çıktıları |
| `eval/results/v33/figure3_live/Figure_3_v33_composite.*` | Bileşik Şekil 3 ve kırpma makbuzu. Panel PNG'leri ile `browser_verification_live.json` sizin makinenizde zaten var. |
| `eval/s12_v33/*` | Tarayıcı harness kaynakları, S12 üreticisi, kehanet betikleri, README |
| `eval/compose_figure3_v33.py` | Şekil 3 birleştirme betiği |
| `docs/SUBMISSION_CHECKLIST_v33.md` | Gönderim kontrol raporu |

## Adımlar (PowerShell, depo kökünde)

```powershell
cd C:\Users\matis\OneDrive\Desktop\foraminifera-fossil
git status                      # temiz olmalı
git pull

# 1) Paketi depo köküne aç (aynı adlı dosyaların üzerine yazar)
Expand-Archive -Path "$HOME\Downloads\repo_update_v33.zip" -DestinationPath . -Force

# 2) Yanlışlıkla eklenen 12 WhatsApp görüntüsünü kaldır
git rm -- "WhatsApp Image 2026-12-08 at 11.48.*"

# 3) (İsteğe bağlı) 30 MB ham canlı yanıtları ekle
Copy-Item "$HOME\Downloads\S12_v33_live_raw_responses.json" eval\results\v33\s12_live_v33\

# 4) Dosyaları sahnele
git add -A
git add --renormalize .
git status --short              # beklenen: A (ekleme) x18 (ham yanıtlarla x19), D (silme) x12, M (değişiklik) x1

# 5) Testler
npm --prefix api test           # 94/94
python -m unittest discover -s eval -p test_revision.py   # 7/7

# 6) Commit ve push
git commit -m "v33: live black-box retest results (crawl, S12-v33), live Figure 3 composite, LF SHA256SUMS, .gitattributes, .zenodo.json; remove stray images"
git push
```

### 7) Release düğümünü yeni commit'e hizala (önerilir)

1. Render yeni commit'i dağıtana kadar bekleyin. Otomatik dağıtım kapalıysa "Manual Deploy" kullanın.
2. Sync betiğini çalıştırın:
   ```powershell
   node api/scripts/sync-release-node.js
   ```
3. `https://foraminifera-fossil.onrender.com/api/health` adresini açın. Beklenen: `status: "ok"`, iki `dataSha256` de `2263a8a6…`, `api.gitCommit` ile `graph.gitCommit` aynı (yeni commit).

### 8) v33 etiketi ve GitHub sürümü (Zenodo'yu bu tetikler)

```powershell
git tag -a v33 -m "GeoKnow v33"
git push origin v33
```

Ardından GitHub'da **Releases → Draft a new release → Tag: v33 → Title: "GeoKnow v33" → Publish release**. `gh` CLI kullanıyorsanız:

```powershell
gh release create v33 --title "GeoKnow v33" --notes "Release v33: Borelis D1 curation, unique answer keys, separate NOT_OBSERVABLE/UNCERTAIN, input validation, WoRMS extant_only=false, release identity, live black-box retest (Dec 11, 2026)."
```

### 9) Zenodo

1. Ön koşul: Zenodo → hesabınız → GitHub sayfasında `datkanber/foraminifera-fossil` için anahtar **açık** olmalı. v32 kaydı bu entegrasyonla oluşturulmuş görünüyor.
2. Sürümü yayımladıktan birkaç dakika sonra v32 kaydının altında **yeni bir sürüm** ve **yeni bir DOI** oluşur. Meta veri `.zenodo.json`'dan alınır.
3. `.zenodo.json` dosyasına tek lisans (MIT) yazdım. v32'de olduğu gibi yeni sürümün **Edit** ekranından **CC BY 4.0**'ı ikinci lisans olarak ekleyip **Publish**'e basın.
4. v32 kaydında yaratıcı ve lisans düzeltmesi yaptıysanız, o düzenleme ekranında da **Publish**'e basmayı unutmayın; aksi halde değişiklikler kaydedilmez.
5. Yeni v33 DOI'sini bana gönderin. Makaledeki "Code and Data Availability" cümlesini v33 DOI'sine ve `v33` etiketine bağlarım; v32 DOI'si önceki sürüm olarak kalır.

## Notlar

- WhatsApp görüntüleri `62a96b1` commit'inin geçmişinde kalır, ancak `v33` etiketinden üretilen Zenodo ZIP'inde yer almaz. Geçmişten de silinmeleri gerekiyorsa (kişisel veri vb.) ayrıca `git filter-repo` ve zorla push gerekir; bu, depoyu klonlamış herkesi etkiler.
- `eval/archive/`, `eval/results/v32/` ve `client/src/assets/scs/revision_v32/` içindeki dosyalar değiştirilmedi. `.gitattributes` bu klasörleri yalnızca bayt bayt korunacak şekilde işaretliyor.
