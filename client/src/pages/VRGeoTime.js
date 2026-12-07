import { useMemo, useRef, useState } from "react";
import { PERIOD_GROUPS, VR_SCENES } from "../data/geologicTime";
import { useLanguage } from "../contexts/LanguageContext";
import GeoTimeScene from "../components/vr-geotime/GeoTimeScene";
import "../styles/pages/vr-geotime.css";

const LEARNING_STEPS = {
  tr: [
    { number: "01", title: "Gözlemle", text: "Canlıları, fosilleri, kayaçları ve yer şekillerini dikkatle incele." },
    { number: "02", title: "Kanıt bul", text: "Gördüğün özelliği geçmiş çevreyle ilişkilendirecek bir kanıt seç." },
    { number: "03", title: "Çıkarım yap", text: "Kanıtın neyi gösterdiğini ve nelerin hâlâ belirsiz olduğunu açıkla." },
  ],
  en: [
    { number: "01", title: "Observe", text: "Look closely at organisms, fossils, rocks and landforms." },
    { number: "02", title: "Find evidence", text: "Choose an observation that can connect the scene to a past environment." },
    { number: "03", title: "Infer", text: "Explain what the evidence suggests and what remains uncertain." },
  ],
};

function VRGeoTime() {
  const { lang } = useLanguage();
  const [activeSceneId, setActiveSceneId] = useState(VR_SCENES[0].id);
  const [activePeriodId, setActivePeriodId] = useState("cambrian");
  const vrButtonTarget = useRef(null);
  const activeScene = VR_SCENES.find((scene) => scene.id === activeSceneId) || VR_SCENES[0];
  const activePeriod = useMemo(
    () => PERIOD_GROUPS.flatMap((group) => group.periods).find((period) => period.id === activePeriodId),
    [activePeriodId]
  );
  const tr = lang === "tr";

  function chooseScene(scene) {
    setActiveSceneId(scene.id);
    setActivePeriodId(scene.periodId);
  }

  return (
    <main className="vr-geotime-page">
      <header className="vr-geotime-hero">
        <div className="vr-geotime-hero-inner">
          <div className="vr-geotime-hero-copy">
            <p className="vr-geotime-eyebrow">{tr ? "Dijital jeoloji · etkileşimli keşif" : "Digital geology · interactive exploration"}</p>
            <h1>VR GeoTime</h1>
            <p className="vr-geotime-intro">
              {tr
                ? "Dünya’nın geçmişinde yolculuk et. Jeolojik zamanı, değişen yaşamı ve kayaçlarda saklı kanıtları 3D sahnelerde keşfet."
                : "Travel through Earth’s past. Explore geological time, changing life and clues preserved in rocks through 3D scenes."}
            </p>
            <div className="vr-geotime-hero-facts">
              <span>{tr ? "4 prototip ortam" : "4 prototype environments"}</span>
              <span>{tr ? "12 jeolojik periyot" : "12 geological periods"}</span>
              <span>{tr ? "Gözlem → kanıt → çıkarım" : "Observe → evidence → infer"}</span>
            </div>
          </div>
          <div className="vr-geotime-hero-mark" aria-hidden="true">
            <span className="vr-geotime-orbit vr-geotime-orbit-one" />
            <span className="vr-geotime-orbit vr-geotime-orbit-two" />
            <span className="vr-geotime-planet" />
            <span className="vr-geotime-mark-caption">4.54 <small>{tr ? "milyar yıl" : "billion years"}</small></span>
          </div>
        </div>
      </header>

      <section className="vr-geotime-explorer ms-container" aria-labelledby="vr-geotime-explorer-title">
        <div className="vr-geotime-section-heading">
          <div>
            <p className="vr-geotime-kicker">{tr ? "Sanal arazi çalışması" : "Virtual field study"}</p>
            <h2 id="vr-geotime-explorer-title">{tr ? "Geçmiş ortamı keşfet" : "Explore a past environment"}</h2>
            <p>{tr ? "Bir sahne seç, çevreyi fareyle döndür ve ayrıntıları incele. Uyumlu bir başlıkla VR moduna geçebilirsin." : "Choose a scene, rotate the view with your mouse and inspect the details. Enter VR with a compatible headset."}</p>
          </div>
          <div className="vr-geotime-vr-control" ref={vrButtonTarget} aria-label={tr ? "VR başlatma kontrolü" : "VR launch control"} />
        </div>

        <div className="vr-geotime-scene-tabs" role="tablist" aria-label={tr ? "VR sahneleri" : "VR scenes"}>
          {VR_SCENES.map((scene, index) => (
            <button
              type="button"
              role="tab"
              aria-selected={scene.id === activeSceneId}
              className={`vr-geotime-scene-tab${scene.id === activeSceneId ? " is-active" : ""}`}
              key={scene.id}
              onClick={() => chooseScene(scene)}
            >
              <span className="vr-geotime-scene-tab-index">0{index + 1}</span>
              <span>{scene.title[lang]}</span>
            </button>
          ))}
        </div>

        <div className="vr-geotime-scene-layout">
          <div className={`vr-geotime-canvas-wrap is-${activeScene.id}`} aria-label={activeScene.title[lang]}>
            <GeoTimeScene
              sceneId={activeScene.id}
              buttonTarget={vrButtonTarget}
              fallbackLabel={tr ? "3D sahne bu tarayıcıda görüntülenemiyor." : "The 3D scene cannot be displayed in this browser."}
            />
            <div className="vr-geotime-canvas-label" aria-hidden="true">
              <span>{activeScene.environment[lang]}</span>
              <span>{activeScene.age[lang]}</span>
            </div>
            <span className="vr-geotime-scene-disclaimer">{tr ? "Şematik 3D görselleştirme" : "Schematic 3D visualization"}</span>
          </div>
          <aside className="vr-geotime-scene-info" aria-live="polite">
            <p className="vr-geotime-kicker">{tr ? "Sahne görevi" : "Scene mission"}</p>
            <h3>{activeScene.title[lang]}</h3>
            <p className="vr-geotime-scene-period">{activeScene.age[lang]}</p>
            <p>{activeScene.description[lang]}</p>
            <div className="vr-geotime-mission">{activeScene.task[lang]}</div>
            <div className="vr-geotime-control-note">
              <strong>{tr ? "Kontroller" : "Controls"}</strong>
              <span>{tr ? "Fareyle sürükle: bakışı döndür · Tekerlek: yakınlaş/uzaklaş · VR butonu: başlığı bağla" : "Drag: rotate view · Scroll: zoom · VR button: enter with headset"}</span>
            </div>
          </aside>
        </div>
      </section>

      <section className="vr-geotime-time-section" aria-labelledby="vr-geotime-time-title">
        <div className="ms-container">
          <div className="vr-geotime-section-heading">
            <div>
              <p className="vr-geotime-kicker">{tr ? "Jeolojik zamanın ölçeği" : "The scale of geological time"}</p>
              <h2 id="vr-geotime-time-title">{tr ? "Bir zaman çizelgesinde milyarlarca yıl" : "Billions of years on one timeline"}</h2>
              <p>{tr ? "Era ve periyotları seçerek ana değişimleri oku. Yaşlar yaklaşık milyon yıl öncesidir." : "Select eras and periods to explore key changes. Ages are approximate millions of years ago."}</p>
            </div>
            <div className="vr-geotime-age-key"><span aria-hidden="true" />{tr ? "Günümüz" : "Present day"}</div>
          </div>

          <div className="vr-geotime-groups">
            <article className="vr-geotime-precambr-card">
              <span className="vr-geotime-group-index">01</span>
              <div>
                <h3>{tr ? "Kambriyen Öncesi" : "Precambrian"}</h3>
                <p className="vr-geotime-group-meaning">{tr ? "Dünya’nın ilk bölümü" : "Earth’s earliest history"}</p>
                <p>{tr ? "Tek bir periyot değildir; Hadeen, Arkeen ve Proterozoyik eonlarını kapsar. Dünya tarihinin yaklaşık %88’ini oluşturur." : "Not a single period; it spans the Hadean, Archean and Proterozoic eons and represents about 88% of Earth’s history."}</p>
                <span className="vr-geotime-age-range">{tr ? "4,54 milyar–539 milyon yıl önce" : "4.54 billion–539 million years ago"}</span>
              </div>
            </article>

            {PERIOD_GROUPS.map((group, index) => (
              <article className={`vr-geotime-era-card is-${group.id}`} key={group.id}>
                <div className="vr-geotime-era-heading">
                  <span className="vr-geotime-group-index">0{index + 2}</span>
                  <div>
                    <h3>{group.name[lang]}</h3>
                    <p className="vr-geotime-group-meaning">{group.meaning[lang]}</p>
                  </div>
                </div>
                <p className="vr-geotime-era-intro">{group.intro[lang]}</p>
                <div className="vr-geotime-period-list">
                  {group.periods.map((period) => (
                    <button
                      type="button"
                      key={period.id}
                      className={`vr-geotime-period${period.id === activePeriodId ? " is-active" : ""}`}
                      aria-pressed={period.id === activePeriodId}
                      onClick={() => setActivePeriodId(period.id)}
                    >
                      <span className="vr-geotime-period-dot" aria-hidden="true" />
                      <span className="vr-geotime-period-name">{period.name[lang]}</span>
                      <span className="vr-geotime-period-age">{period.age[lang]}</span>
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>

          {activePeriod && (
            <div className="vr-geotime-period-detail" aria-live="polite">
              <span className="vr-geotime-period-detail-label">{tr ? "Zaman çizelgesinde seçili" : "Selected on the timeline"}</span>
              <h3>{activePeriod.name[lang]}</h3>
              <span>{activePeriod.age[lang]}</span>
              <p>{activePeriod.summary[lang]}</p>
              {VR_SCENES.some((scene) => scene.periodId === activePeriod.id) && (
                <button
                  type="button"
                  className="vr-geotime-open-scene"
                  onClick={() => chooseScene(VR_SCENES.find((scene) => scene.periodId === activePeriod.id))}
                >
                  {tr ? "Bu dönem sahnesini aç" : "Open this period’s scene"} <span aria-hidden="true">→</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="vr-geotime-learning ms-container" aria-labelledby="vr-geotime-learning-title">
        <div className="vr-geotime-section-heading">
          <div>
            <p className="vr-geotime-kicker">{tr ? "Keşiften öğrenmeye" : "From exploration to learning"}</p>
            <h2 id="vr-geotime-learning-title">{tr ? "Bir jeolojik dedektif gibi düşün" : "Think like a geological detective"}</h2>
            <p>{tr ? "Her sahne, gözlemden kanıta ve oradan gerekçeli bir çıkarıma ilerleyen bir öğrenme görevi sunar." : "Each scene offers a learning task that moves from observation to evidence and a reasoned inference."}</p>
          </div>
        </div>
        <div className="vr-geotime-learning-steps">
          {LEARNING_STEPS[lang].map((step) => (
            <article className="vr-geotime-learning-step" key={step.number}>
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
        <aside className="vr-geotime-science-note">
          <span aria-hidden="true">i</span>
          <p>
            {tr
              ? "Bilimsel not: Jeolojik periyotlar eşit uzunlukta değildir ve sınır yaşları yeni ölçümlerle güncellenebilir. Bir periyot boyunca iklim ve canlı toplulukları dünyanın her yerinde aynı olmaz. Sahnelerdeki kesin bilinmeyen renk ve çevre ayrıntıları bilimsel bulgulardan ayrılmalıdır; seçilen dört ortam, eğitim amaçlı şematik tasarımlardır."
              : "Science note: Geological periods are not equal in length, and boundary ages may be revised as measurements improve. Climate and communities varied across regions within each period. Uncertain colors and environmental details should be distinguished from evidence; these four scenes are schematic educational designs."}
          </p>
        </aside>
      </section>
    </main>
  );
}

export default VRGeoTime;
