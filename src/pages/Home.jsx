import AboutContent from '../components/AboutContent.jsx';
import GalleryContent from '../components/GalleryContent.jsx';
import QuickMenu from '../components/QuickMenu.jsx';

export default function Home() {
  return (
    <>
      <section className="hero-image" aria-label="SPYDER BASEBALL COMBINE — NEXT UP BASEBALL">
        <img
          src="/images/hero-main-1672.jpg"
          srcSet="/images/hero-main-900.jpg 900w, /images/hero-main-1672.jpg 1672w"
          sizes="100vw"
          width="1672"
          height="941"
          alt="SPYDER BASEBALL COMBINE — NEXT UP BASEBALL. 스프린트 측정 중인 선수"
          fetchpriority="high"
        />
        {/* 가장자리 붉은 비네트 + 하단을 어두운 레드로 녹여 페이지와 자연스럽게 연결 */}
        <div className="hero-tint" aria-hidden="true" />
      </section>
      <QuickMenu />
      <AboutContent />
      <GalleryContent />
    </>
  );
}
