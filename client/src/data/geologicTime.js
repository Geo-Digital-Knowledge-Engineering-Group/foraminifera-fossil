export const PERIOD_GROUPS = [
  {
    id: "paleozoic",
    name: { tr: "Paleozoyik", en: "Paleozoic" },
    meaning: { tr: "Eski yaşam", en: "Ancient life" },
    intro: {
      tr: "Deniz canlılarının çeşitlenmesiyle başlayan bu era; bitkilerin ve hayvanların karaya yayılmasına, ilk ormanların gelişmesine sahne oldu.",
      en: "Beginning with the diversification of marine life, this era saw plants and animals spread onto land and the first forests develop.",
    },
    periods: [
      {
        id: "cambrian",
        name: { tr: "Kambriyen", en: "Cambrian" },
        age: { tr: "539–487 milyon yıl önce", en: "539–487 million years ago" },
        summary: {
          tr: "Deniz yaşamı büyük ölçüde çeşitlendi; trilobitler ve başka erken hayvanlar fosil kayıtlarında belirginleşti.",
          en: "Marine life diversified dramatically; trilobites and other early animals became prominent in the fossil record.",
        },
      },
      {
        id: "ordovician",
        name: { tr: "Ordovisiyen", en: "Ordovician" },
        age: { tr: "487–443 milyon yıl önce", en: "487–443 million years ago" },
        summary: {
          tr: "Deniz ekosistemleri zenginleşti; periyodun sonunda buzullaşma ve büyük bir yok oluş yaşandı.",
          en: "Marine ecosystems flourished; glaciation and a major extinction occurred near the end of the period.",
        },
      },
      {
        id: "silurian",
        name: { tr: "Silüriyen", en: "Silurian" },
        age: { tr: "443–420 milyon yıl önce", en: "443–420 million years ago" },
        summary: {
          tr: "Küçük kara bitkileri yayılmaya başladı ve karasal ekosistemlerin temelleri gelişti.",
          en: "Small land plants spread, helping establish the foundations of terrestrial ecosystems.",
        },
      },
      {
        id: "devonian",
        name: { tr: "Devoniyen", en: "Devonian" },
        age: { tr: "420–359 milyon yıl önce", en: "420–359 million years ago" },
        summary: {
          tr: "Balıklar çeşitlendi; ilk ormanlar ve erken dört uzuvlu omurgalılar ortaya çıktı.",
          en: "Fish diversified, while the first forests and early four-limbed vertebrates appeared.",
        },
      },
      {
        id: "carboniferous",
        name: { tr: "Karbonifer", en: "Carboniferous" },
        age: { tr: "359–299 milyon yıl önce", en: "359–299 million years ago" },
        summary: {
          tr: "Bazı bölgelerdeki bataklık ormanlarında biriken bitki kalıntıları, uygun koşullarda kömür oluşumuna katkı sağladı.",
          en: "Plant remains accumulated in swamp forests in some regions and, under suitable conditions, contributed to coal formation.",
        },
      },
      {
        id: "permian",
        name: { tr: "Permiyen", en: "Permian" },
        age: { tr: "299–252 milyon yıl önce", en: "299–252 million years ago" },
        summary: {
          tr: "Pangea süperkıtası bir araya geldi; geniş kurak alanlar oluştu ve periyodun sonunda büyük bir yok oluş yaşandı.",
          en: "The supercontinent Pangaea assembled, extensive arid regions developed, and a major extinction occurred at the end.",
        },
      },
    ],
  },
  {
    id: "mesozoic",
    name: { tr: "Mezozoyik", en: "Mesozoic" },
    meaning: { tr: "Orta yaşam", en: "Middle life" },
    intro: {
      tr: "Dinozorların ortaya çıkıp çeşitlendiği bu era boyunca Pangea parçalanarak kıtaların bugünkü konumlarına doğru hareket etmesine zemin hazırladı.",
      en: "Dinosaurs emerged and diversified as Pangaea broke apart, setting the continents on a path toward their present positions.",
    },
    periods: [
      {
        id: "triassic",
        name: { tr: "Triyas", en: "Triassic" },
        age: { tr: "252–201 milyon yıl önce", en: "252–201 million years ago" },
        summary: {
          tr: "İlk dinozorlar ve erken memeliler ortaya çıktı; bazı bölgelerde kurak kara ortamları yaygındı.",
          en: "The first dinosaurs and early mammals appeared; arid land environments were widespread in some regions.",
        },
      },
      {
        id: "jurassic",
        name: { tr: "Jura", en: "Jurassic" },
        age: { tr: "201–143 milyon yıl önce", en: "201–143 million years ago" },
        summary: {
          tr: "Büyük dinozorlar ve kozalaklı ormanlar öne çıktı; kıtalar birbirinden ayrılmaya devam etti.",
          en: "Large dinosaurs and conifer forests flourished as the continents continued to separate.",
        },
      },
      {
        id: "cretaceous",
        name: { tr: "Kretase", en: "Cretaceous" },
        age: { tr: "143–66 milyon yıl önce", en: "143–66 million years ago" },
        summary: {
          tr: "Çiçekli bitkiler yayıldı; kuş olmayan dinozorlar periyodun sonunda yok oldu.",
          en: "Flowering plants spread; non-avian dinosaurs went extinct at the end of the period.",
        },
      },
    ],
  },
  {
    id: "cenozoic",
    name: { tr: "Senozoyik", en: "Cenozoic" },
    meaning: { tr: "Yeni yaşam", en: "Recent life" },
    intro: {
      tr: "Kuş olmayan dinozorların yok oluşunun ardından memeliler çeşitlendi; daha yakın zamanlarda buzullaşmalar ve insanlar yeryüzünü şekillendirdi.",
      en: "After the extinction of non-avian dinosaurs, mammals diversified; later, glaciations and humans shaped the Earth.",
    },
    periods: [
      {
        id: "paleogene",
        name: { tr: "Paleojen", en: "Paleogene" },
        age: { tr: "66–23 milyon yıl önce", en: "66–23 million years ago" },
        summary: {
          tr: "Kuş olmayan dinozorların yok oluşundan sonra memeli grupları ve yeni ekosistemler çeşitlendi.",
          en: "Mammal groups and new ecosystems diversified after the extinction of non-avian dinosaurs.",
        },
      },
      {
        id: "neogene",
        name: { tr: "Neojen", en: "Neogene" },
        age: { tr: "23–2,58 milyon yıl önce", en: "23–2.58 million years ago" },
        summary: {
          tr: "Günümüzdekilere daha çok benzeyen memeli toplulukları ve kara ekosistemleri gelişti.",
          en: "Mammal communities and land ecosystems increasingly resembled those of today.",
        },
      },
      {
        id: "quaternary",
        name: { tr: "Kuvaterner", en: "Quaternary" },
        age: { tr: "2,58 milyon yıl önce–günümüz", en: "2.58 million years ago–present" },
        summary: {
          tr: "Tekrarlayan buzul ve buzularası dönemler yaşandı; mamutlar ve insanlar farklı çevrelere yayıldı.",
          en: "Repeated glacial and interglacial cycles occurred as mammoths and humans spread into different environments.",
        },
      },
    ],
  },
];

export const VR_SCENES = [
  {
    id: "cambrian",
    periodId: "cambrian",
    title: { tr: "Kambriyen denizi", en: "Cambrian sea" },
    age: { tr: "539–487 milyon yıl önce", en: "539–487 million years ago" },
    environment: { tr: "Sığ deniz tabanı", en: "Shallow seafloor" },
    description: {
      tr: "Deniz tabanındaki erken hayvanları ve bıraktıkları izleri gözlemleyin. Trilobitler, Kambriyen fosil kayıtlarının tanınan örneklerindendir.",
      en: "Observe early animals and the traces they left on the seafloor. Trilobites are among the recognizable examples in the Cambrian fossil record.",
    },
    task: {
      tr: "Görev: Bir canlıyı veya iz fosilini seçin; hangi gözleminiz onu tanımanıza yardımcı oldu?",
      en: "Mission: Choose an organism or trace fossil. Which observation helped you identify it?",
    },
  },
  {
    id: "carboniferous",
    periodId: "carboniferous",
    title: { tr: "Karbonifer bataklığı", en: "Carboniferous swamp" },
    age: { tr: "359–299 milyon yıl önce", en: "359–299 million years ago" },
    environment: { tr: "Bataklık ormanı (örnek ortam)", en: "Swamp forest (example setting)" },
    description: {
      tr: "Bitki kalıntılarını yüzeydeki orman ve yer altındaki katman kesitiyle karşılaştırın. Bataklık ormanları her yerde değil, belirli bölgelerde ve koşullarda gelişti.",
      en: "Compare plant remains in the forest with the underground layers. Swamp forests developed in particular regions and conditions, not everywhere.",
    },
    task: {
      tr: "Görev: Bitki kalıntılarından kömür oluşumuna giden kanıt zincirini kurun.",
      en: "Mission: Build the chain of evidence connecting plant remains to coal formation.",
    },
  },
  {
    id: "jurassic",
    periodId: "jurassic",
    title: { tr: "Jura kara ekosistemi", en: "Jurassic land ecosystem" },
    age: { tr: "201–143 milyon yıl önce", en: "201–143 million years ago" },
    environment: { tr: "Kara ekosistemi ve kıta görünümü", en: "Land ecosystem and continental setting" },
    description: {
      tr: "Canlıların yaşadığı çevreyi ve kıtaların konumunu birlikte inceleyin. Görsel, belirli bir bölgeye ait olmayan şematik bir Jura ortamıdır.",
      en: "Explore organisms and continental geography together. This is a schematic Jurassic environment, not a reconstruction of one specific locality.",
    },
    task: {
      tr: "Görev: Fosil dağılımını kıta konumları ve olası yaşam ortamlarıyla ilişkilendirin.",
      en: "Mission: Relate fossil distribution to continental positions and possible habitats.",
    },
  },
  {
    id: "quaternary",
    periodId: "quaternary",
    title: { tr: "Kuvaterner buzul çevresi", en: "Quaternary glacial landscape" },
    age: { tr: "2,58 milyon yıl önce–günümüz", en: "2.58 million years ago–present" },
    environment: { tr: "Buzul vadisi", en: "Glacial valley" },
    description: {
      tr: "Buzulun aşındırdığı vadiyi ve taşıdığı malzemeleri inceleyin. Kuvaterner boyunca soğuk dönemler, daha ılıman aralıklarla tekrarlandı.",
      en: "Inspect the valley shaped by ice and the material it carried. Cold stages recurred alongside warmer intervals during the Quaternary.",
    },
    task: {
      tr: "Görev: Vadideki bir yer şekli veya tortuyu bulun; bunu hangi buzul süreci açıklayabilir?",
      en: "Mission: Find a landform or deposit in the valley. Which glacial process could explain it?",
    },
  },
];
