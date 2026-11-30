import { useContext, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useAuth } from '../features/authentication/presentation/use-auth';
import { ImageContext } from '../features/image-assets/presentation/image-context';
import { PersonalPhotoWeb } from '../features/image-assets/presentation/personal-photo.web';
import { selectWebImage } from '../features/image-assets/infrastructure/image-selection.web';
export function PersonalPhotoComposition({
  children,
}: {
  children: ReactNode;
}) {
  const state = useAuth(),
    gateway = useContext(ImageContext);
  return Platform.OS === 'web' && gateway && state.kind === 'ready' ? (
    <PersonalPhotoWeb
      key={state.identity.userId + ':' + state.generation}
      gateway={gateway}
      select={selectWebImage}
    >
      {children}
    </PersonalPhotoWeb>
  ) : (
    children
  );
}
