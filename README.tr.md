# CareerTower

İş araman için bir kontrol kulesi.

[English](README.md) · **Türkçe**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Agent Skill](https://img.shields.io/badge/Agent_Skill-open_format-555555.svg)

![CareerTower portalı](docs/screenshots/hero.png)

CareerTower açık kaynaklı bir Agent Skill. Claude'u, bilgisayarındaki tek bir klasörde çalışan bir iş arama kontrol kulesine dönüştürür. Adı Kule olarak doğdu: yazarının kendi iş araması için kurduğu portal.

## Ne yapar

- **CV'ni kişisel bir portala dönüştürür.** Kısa bir kurulum görüşmesiyle, sunucu ve hesap gerektirmeden her tarayıcıda açabileceğin tek bir HTML sayfası oluşturur.
- **Her şehirde sana uygun ilanlar bulur.** Claude hedef şehrindeki güncel iş sitelerini araştırır, uygun rolleri puanlar ve yeni ilanları takip eder.
- **Kendi sesinle başvuru taslakları yazar.** Claude ön yazıları, CV uyarlamalarını ve takip mesajlarını gerçek deneyimlerinden yola çıkarak yazar. Gönderimi her zaman sen yaparsın.

## Nasıl çalışır

```mermaid
flowchart LR
  CV["CV'n"] --> Setup["Kurulum görüşmesi"] --> WS["Bilgisayarındaki çalışma klasörü"] --> Portal["portal.html"]
  Scan["“Yeni ilanları tara”"] --> Jobs["İlanlar eklenir"] --> WS
  Write["“Ön yazı yaz”"] --> Letter["Senin sesinle ön yazı"] --> WS
```

CV'nle 5-10 dakikalık bir kurulum görüşmesiyle başla. Henüz bir CV'n yoksa beş kısa soruyu yanıtlaman yeterli. Claude profilini, tercihlerini, ilanları ve taslakları bilgisayarındaki tek bir klasöre (varsayılan: `~/CareerTower/`) düz dosyalar olarak kaydeder ve kendi başına çalışan bir `portal.html` üretir. Her ilan taramasında, ön yazı taslağında ya da başvuru güncellemesinde Claude bu dosyaları yeniler ve sayfayı yeniden oluşturur. Tarayıcıda eklediğin durum işaretlerini ve notları küçük bir JSON dosyası olarak dışa aktarıp klasöre geri birleştirebilirsin.

## Hızlı başlangıç

### Claude Code

CareerTower henüz Claude eklenti dizininde yok, bu yüzden orada arayınca çıkmaz. Doğrudan bu depodan kur; eklenti aynısı. Bir arkadaşınla paylaşmak için aşağıdaki iki komutu göndermen yeter.

Pazar yerini ekle ve eklentiyi kur:

```text
/plugin marketplace add mystafe/careertower
/plugin install careertower@careertower
```

Ya da terminalden tek adımda kur:

```bash
claude plugin install careertower --marketplace mystafe/careertower
```

Bu kurulum CareerTower'ı kullanıcın için kurar; her klasörde ve her oturumda çalışır. Yalnız bir proje klasöründe kalsın istersen kurulum komutuna `--scope project` ekle.

### claude.ai

1. `plugins/careertower/skills/careertower` klasörünü ZIP olarak indir (ZIP dosyasının en üst düzeyinde `careertower` klasörü olmalı).
2. claude.ai'de **Customize › Skills › + › Upload a skill** yolunu izle ve ZIP dosyasını yükle.
3. Claude'un `portal.html` dosyasını oluşturabilmesi için **Code execution** seçeneğinin açık olduğundan emin ol.

### Codex, Gemini CLI, Cursor ve diğer ajanlar

CareerTower'ın çekirdeği tek bir [Agent Skill](https://agentskills.io) klasörü: `plugins/careertower/skills/careertower`. Agent Skills okuyan başka ajanlar da bu klasörü kullanabilir. Gereken yalnız bu klasör. Kısa komutlar (`/careertower:start` ve diğerleri) yalnız Claude Code'da var.

**Deponun bir kopyasından.** Skill'in tek bir kopyası olur ve `git pull` onu bütün ajanlar için günceller:

```bash
git clone https://github.com/mystafe/careertower.git
python3 careertower/tools/install_skill.py
```

Bu komut skill'i `~/.agents/skills/careertower` klasörüne bağlar. [Codex](https://learn.chatgpt.com/docs/build-skills) ve [Gemini CLI](https://geminicli.com/docs/cli/skills/) belgeleri bu klasörü gösteriyor (Aralık 2026). Cursor'ın da okuduğu söyleniyor; okumazsa `--dest ~/.cursor/skills` kullan. Davranışını değiştirebilirsin:

| Seçenek | Ne yapar |
|---|---|
| `--dest <klasör>` | Başka bir skill klasörüne kurar. Örneğin Codex skill'i listelemezse `~/.codex/skills`, Antigravity CLI için `~/.gemini/skills` |
| `--project <klasör>` | Yalnız bir proje için `<klasör>/.agents/skills` içine kurar |
| `--copy` | Klasörü bağlamak yerine kopyalar (bağlantıya izin verilmeyen yerlerde, örneğin bazı Windows kurulumlarında, kendiliğinden bunu yapar) |
| `--remove` | Kurulumu kaldırır |

**Ya da ajanın kendi kurucusunu kullan.** Bu komutlar her ajanın kendi belgesinden; CareerTower ile henüz denenmedi. Kopya oluştururlar; güncellemek için yeniden çalıştır:

| Ajan | Nasıl |
|---|---|
| Codex | Codex'e şunu yaz: `$skill-installer install https://github.com/mystafe/careertower/tree/main/plugins/careertower/skills/careertower` (`~/.codex/skills` içine kurar) |
| Gemini CLI | `gemini skills install https://github.com/mystafe/careertower.git --path plugins/careertower/skills/careertower` |
| Cursor ve diğerleri | `npx skills add https://github.com/mystafe/careertower/tree/main/plugins/careertower/skills/careertower` |

**Sonra yeni bir oturum aç ve iste.** Diğer ajanlarda CareerTower komutları yok. Skill'in adını söyle ve ne istediğini yaz:

| Claude Code'da | Codex'te | Diğer ajanlarda |
|---|---|---|
| `/careertower:start` | `$careertower start` | "CareerTower ile iş aramama başla" |
| `/careertower:scan Berlin` | `$careertower scan Berlin` | "CareerTower: Berlin'de ilan tara" |
| `/careertower:letter Tidewell` | `$careertower letter Tidewell` | "CareerTower: Tidewell için ön yazı yaz" |

Portal için Python 3 gerekir. CareerTower Claude ile test edildi. Diğer ajan desteği yeni: kurulum betiği denendi, ama bu ajanlarda iş akışının tamamı henüz denenmedi.

### Aramaya başla

Yeni bir sohbet aç, Claude'a CV'ni ver (PDF, Word ya da yapıştırılmış metin) ve şunu yaz:

> İş aramama başlamama yardım et.

Ya da Claude Code'da `/careertower:start` yaz.

## Komutlar

Claude Code'da her komut `/careertower:` ile başlar. `/careertower` yazıp listeden seçebilirsin.

| Komut | Ne yapar |
|---|---|
| `/careertower:start [CV]` | Kurulum ya da kaldığın yerden devam: CV'ni okur, kısa görüşmeyi yapar, portalını kurar |
| `/careertower:scan [odak]` | Sana uyan yeni ilanları arar |
| `/careertower:letter <şirket>` | Senin sesinle ön yazı ya da takip mesajı hazırlar |
| `/careertower:update <haber>` | Haberi kaydeder: "başvurdum", "cuma mülakatım var", "olumsuz döndüler" |
| `/careertower:portal` | Portalını yeniden derler ve nerede olduğunu söyler |

Komut kullanmak zorunda değilsin. "İş aramama başlamama yardım et" gibi düz cümleler de çalışır, hem Claude Code'da hem claude.ai'de.

## Söyleyebileceklerin

- “İş aramama başlamama yardım et” (CV'ni ekle ya da yapıştır)
- “Yeni ilanları tara” veya “Yeni bir şey var mı?”
- “Tidewell için ön yazı yaz” veya “CV'mi bu role göre uyarla”
- “Tidewell'e başvurdum” / “Haftaya görüşmem var” / “Olumsuz döndüler”
- “Başvurum için takip mesajı yazmama yardım et”
- “Portal değişikliklerimi ekle” (tarayıcıdan notları veya durum işaretlerini dışa aktardıktan sonra)
- “Portalımın adı Kule olsun” (sen bir ad seçene kadar adı CareerTower)

## Portalda neler var

| Bölüm | Ne gösterir |
|---|---|
| **Gökyüzü** | Hedef şehrindeki canlı gökyüzü, yerel saat ve şehir silueti. |
| **Biniş kartı** | Rotan (bulunduğun şehirden hedef şehre), adın, birincil hedef rolün ve sıradaki adımın. |
| **Göstergeler** | Açık ilanlar, haftalık hedefine göre bu haftaki başvuruların, görüşmeler ve teklifler. |
| **Kalkışlar** | Sıralanabilir ve filtrelenebilir çevirmeli panoda sana uyan ilanlar, sayfa başına on tane. |
| **İlan ayrıntısı** | Yandan açılan bir panel: uyum puanı ve gerekçesi, maaş (ilan bilgisi veya tahmin), ne zaman başvurduğun ve ne zaman takip edeceğin, ön yazı taslağı; ilan bağlantısı ve durum altta. ‹ › (ya da ok tuşları) açıldığı listede bir önceki ve sonraki ilana geçer. |
| **Pasaport** | Son başvuruların aşamasına göre renklendirilmiş damgalar halinde, ardından takip gününe göre gruplanmış tüm başvuruların, öncelikleriyle. Sayfa başına on tane; geniş ekranda sayfa, liste yanındaki sütun kadar uzayana dek büyür. **Yeniden tara** Claude'dan yeni tarama ister. |
| **Radar** | Son ilan taraman: ne zaman yapıldığı, hangi kaynaklara bakıldığı ve nelerin yeni olduğu. Her yeni ilan bir nokta (merkeze yakın = daha uyumlu); dokununca ayrıntısı açılır. **Yeniden tara** kısa bir form açar: kendi tercihlerinden gelen yerler, roller ve kaynaklar (hepsi seçili), başvurduğun ilanların yeniden kontrolü ve serbest metin kutusu. İstek, dışa aktardığın değişikliklerle gider. |
| **Seyir defteri** | Doğrudan portalda tuttuğun serbest notlar. |

Portal gündüz açık, gece koyu tema kullanır. Sayfadaki hareketler duraklatılabilir ve sisteminin hareket azaltma ayarına uyar.

| Gündüz | Kalkışlar ve ilan ayrıntısı | Telefon |
|---|---|---|
| ![Açık tema](docs/screenshots/day.png) | ![Kalkışlar panosu ve ilan ayrıntısı](docs/screenshots/departures.png) | ![Telefon, koyu tema](docs/screenshots/phone.png) |

Kurmadan önce görmek ister misin? Depoyu klonla ve `examples/ana/portal.html` dosyasını aç: Lizbon'dan Berlin'e taşınan kurgusal ürün tasarımcısı Ana'nın portalı.

## Gizlilik ve güvenlik

Bu kurallar CareerTower'ın parçasıdır ve kapatılamaz:

- **Claude hazırlar, sen gönderirsin.** CareerTower asla başvuru göndermez, başvuru formu doldurmaz, işverene mesaj atmaz, hesap açmaz, parola istemez ya da yazmaz.
- **Verilerin bilgisayarında kalır.** CV'n, taban maaş beklentin, iletişim bilgilerin ve çalışma klasöründeki dosyalar yerel klasöründe kalır. Web aramalarına, URL'lere ya da üçüncü taraf formlara gönderilmez.
- **Kısıtlı sitelerden veri kazımaz.** CareerTower yalnızca herkese açık ilan sayfalarını okur. Otomatik erişimi yasaklayan sitelerden (LinkedIn dahil) veri kazımaz. Giriş gerektiren siteler için e-posta ilan uyarılarını kullanabilir, oturumu kendin açıp Claude'un yalnızca ilanları okumasını sağlayabilir ya da o siteyi atlayıp şirketlerin kendi kariyer sayfalarına bakabilirsin.
- **Yazı tipleri.** `portal.html` dosyasını açtığında tarayıcın yazı tiplerini Google Fonts üzerinden yükler. Bu istekte çalışma klasöründeki hiçbir veri gönderilmez.
- **Güncelleme denetimi.** Claude portalını yeniden oluştururken, en fazla günde bir kez, GitHub'dan CareerTower'ın en yeni sürüm numarasını okur; daha yeni bir sürüm varsa portal nasıl güncelleyeceğini gösterir. Portalın kendisi bunun için internete çıkmaz; seninle ilgili hiçbir şey gönderilmez. Kapatmak için asistanından iste (`settings.json` içinde `update_check: false`).

## Diller ve şehirler

- **Her şehir:** CareerTower her şehir için ya da uzaktan iş aramalarında çalışır. Kurulum sırasında Claude hedef şehrindeki güncel iş sitelerini canlı olarak araştırır ve hangilerini kullanacağını seçmeni ister. `references/countries.json` yalnızca başlangıç ipuçlarını tutar.
- **Portal ve içerik dilleri:** Portal arayüzü şu an İngilizce ve Türkçe olarak mevcut. Claude'un yazdığı her şey (uyum gerekçeleri, özetler, notlar, ön yazılar) doğrudan seçtiğin dilde yazılır, sonradan makine çevirisiyle çevrilmez. Portalı bir dilde kullanıp başvurularını başka bir dilde yazabilirsin.
- **Arayüz dili ekle:** `plugins/careertower/skills/careertower/` içinde `assets/i18n/en.json` dosyasını `<lang>.json` adıyla kopyala, metinleri çevir ve tüm anahtarların eşleştiğini doğrulamak için `scripts/check_i18n.py` betiğini çalıştır.

## Sık sorulan sorular

**Ücretsiz mi?**
Evet. CareerTower ücretsiz ve MIT lisansıyla sunuluyor. Çalıştırmak için bir ajan gerekir: Claude (Claude Code ya da Code execution açık bir claude.ai hesabı) ya da Agent Skills okuyan başka bir ajan.

**Benim yerime başvuru yapar mı?**
Hayır, bilinçli olarak yapmaz. Claude ilanları bulur, aşamaları takip eder ve senin sesinle taslaklar hazırlar. Her başvuruyu sen gözden geçirir ve gönderirsin.

**Verilerim nerede duruyor?**
Bilgisayarındaki tek bir klasörde (varsayılan: `~/CareerTower/`), düz JSON, CSV ve Markdown dosyalarıyla üretilen `portal.html` dosyası olarak. CareerTower'ın bir sunucusu ya da hesabı yok. Tarayıcıda eklediğin notlar ve durum işaretleri dışa aktarana kadar `localStorage` içinde kalır.

**Başka ajanlarla çalışır mı?**
Evet. Agent Skills açık bir format; Codex, Gemini CLI, Cursor ve başka araçlar skill klasörlerini okuyabiliyor. Bkz. [Codex, Gemini CLI, Cursor ve diğer ajanlar](#codex-gemini-cli-cursor-ve-diğer-ajanlar). CareerTower'ın kurulumu ve iş akışı Claude ile test edildi; diğer ajan desteği yeni.

**Görünümünü değiştirebilir miyim?**
Evet. Portal, `assets/portal/` içinde framework ve derleme adımı olmadan düz HTML, CSS ve JavaScript ile yazıldı. Şablonu ya da stilleri düzenleyip `portal.html` dosyasını yeniden oluşturabilir ya da doğrudan sayfa üzerinden açık ve koyu tema arasında geçiş yapabilirsin.

## Katkıda bulunma

Katkıda bulunabilirsin. Nasıl başlayacağını görmek için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bak. Yardımcı olabileceğin yerler:

- `assets/i18n/` klasörüne yeni bir arayüz dili ekle ve `scripts/check_i18n.py` ile kontrol et.
- `references/countries.json` dosyasında ülken için iş sitesi ipuçları ekle ya da güncelle.
- `assets/portal/` içindeki portal düzenini, stillerini veya erişilebilirliğini geliştir.

## Künye ve lisans

Fikir ve tasarım: Mustafa Evleksiz (https://mustafaevleksiz.com)

Lisans: [MIT](LICENSE)
