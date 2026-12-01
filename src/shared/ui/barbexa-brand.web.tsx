import { StaticImageWeb } from './static-image.web';

export function BarbexaBrand() {
  return (
    <span className="bx-brand bx-brand--official">
      <StaticImageWeb
        src="/images/barbexa-logo.png"
        width={56}
        height={56}
        alt=""
        loading="lazy"
        decoding="async"
      />
      <span>Barbexa</span>
    </span>
  );
}
