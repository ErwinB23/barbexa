import { useContext, useState, type ReactNode } from 'react';
import { ImageContext } from '../features/image-assets/presentation/image-context';
import { PersonalPhotoWeb } from '../features/image-assets/presentation/personal-photo.web';
import { ShopPhotoWeb } from '../features/image-assets/presentation/shop-photo.web';
import { selectWebImage } from '../features/image-assets/infrastructure/image-selection.web';
import { ShopPhotoContext } from '../shared/ui/shop-photo-context';
export function ShopPhotoComposition({ children }: { children: ReactNode }) {
  const gateway = useContext(ImageContext);
  const [revision, setRevision] = useState(0),
    [profileRevision, setProfileRevision] = useState(0);
  const scope = gateway?.identityScope() ?? '';
  return (
    <ShopPhotoContext.Provider
      value={{
        render: gateway
          ? (shop, name) => (
              <ShopPhotoWeb
                key={scope + ':' + shop + ':' + revision}
                gateway={gateway}
                shopId={shop}
                name={name}
              />
            )
          : null,
        profile: gateway
          ? (shop, name) => (
              <ShopPhotoWeb
                key={scope + ':profile:' + shop + ':' + profileRevision}
                gateway={gateway}
                shopId={shop}
                name={name}
                purpose="profile"
              />
            )
          : null,
        editor: gateway
          ? (shop) => (
              <div className="bx-shop-identity" key={scope + ':' + shop}>
                <header className="bx-shop-identity-heading">
                  <h2>Identidad visual</h2>
                  <p>
                    Portada e imagen de perfil independientes para tu barbería.
                  </p>
                </header>
                <div className="bx-shop-identity-grid">
                  <PersonalPhotoWeb
                    key={scope + ':' + shop + ':cover'}
                    gateway={gateway}
                    shopId={shop}
                    select={selectWebImage}
                    onSaved={() => setRevision((value) => value + 1)}
                  />
                  <PersonalPhotoWeb
                    key={scope + ':' + shop + ':profile'}
                    gateway={gateway}
                    shopId={shop}
                    shopPurpose="profile"
                    select={selectWebImage}
                    onSaved={() => setProfileRevision((value) => value + 1)}
                  />
                </div>
              </div>
            )
          : null,
      }}
    >
      {children}
    </ShopPhotoContext.Provider>
  );
}
