import { useContext, type ReactNode } from 'react';
import { ImageContext } from '../features/image-assets/presentation/image-context';
import { ProfessionalPhotoWeb } from '../features/image-assets/presentation/professional-photo.web';
import { ProfessionalPhotoContext } from '../shared/ui/professional-photo-context';
import { PersonalPhotoContext } from '../shared/ui/personal-photo-context';
export function ProfessionalPhotoComposition({
  children,
}: {
  children: ReactNode;
}) {
  const gateway = useContext(ImageContext),
    personal = useContext(PersonalPhotoContext);
  return (
    <ProfessionalPhotoContext.Provider
      value={
        gateway
          ? (shop, barber, name) => (
              <ProfessionalPhotoWeb
                key={
                  shop +
                  ':' +
                  barber +
                  ':' +
                  (gateway.identityScope() ?? '') +
                  ':' +
                  personal.url
                }
                gateway={gateway}
                shopId={shop}
                barberId={barber}
                name={name}
              />
            )
          : null
      }
    >
      {children}
    </ProfessionalPhotoContext.Provider>
  );
}
