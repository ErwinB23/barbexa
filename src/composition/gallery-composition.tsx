import { useContext, useState, type ReactNode } from 'react';
import { ImageContext } from '../features/image-assets/presentation/image-context';
import { GalleryViewWeb } from '../features/image-assets/presentation/gallery-view.web';
import { GalleryEditorWeb } from '../features/image-assets/presentation/gallery-editor.web';
import { selectWebImage } from '../features/image-assets/infrastructure/image-selection.web';
import { GalleryContext } from '../shared/ui/gallery-context';
export function GalleryComposition({ children }: { children: ReactNode }) {
  const gateway = useContext(ImageContext);
  const [revision, setRevision] = useState(0);
  const scope = gateway?.identityScope() ?? '';
  return (
    <GalleryContext.Provider
      value={{
        render: gateway
          ? (shop, name) => (
              <GalleryViewWeb
                key={scope + ':' + shop + ':' + revision}
                gateway={gateway}
                shopId={shop}
                name={name}
              />
            )
          : null,
        editor: gateway
          ? (shop) => (
              <GalleryEditorWeb
                key={scope + ':' + shop}
                gateway={gateway}
                shopId={shop}
                select={selectWebImage}
                onSaved={() => setRevision((value) => value + 1)}
              />
            )
          : null,
      }}
    >
      {children}
    </GalleryContext.Provider>
  );
}
