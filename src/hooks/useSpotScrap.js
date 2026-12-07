import { useRecoilValue, useRecoilCallback } from 'recoil';
import authAtom from '../recoil/auth';
import userAtom from '../recoil/user';
import api from '../utils/axiosInstance';
import { tokenStorage } from '../utils/tokenStorage';
import scrapStateAtom from '../recoil/scrapState';
import { useNavigate } from 'react-router-dom';

export const useSpotScrap = ({
  setSpotMarkers,
  selectedSpot,
  setSelectedSpot,
}) => {
  const token = useRecoilValue(authAtom)?.accessToken;
  const user = useRecoilValue(userAtom);
  const navigate = useNavigate();
  const getCurrentUser = useRecoilCallback(
    ({ snapshot }) =>
      () =>
        snapshot.getLoadable(userAtom).getValue(),
    [],
  );

  const handleSpotScrap = useRecoilCallback(
    ({ snapshot, set }) =>
      async (spotId) => {
        if (!user) {
          navigate('/login-notice');
          return;
        }

        const scrapState = await snapshot.getPromise(scrapStateAtom);
        const currentScrap = scrapState[spotId];
        const isScraped = currentScrap?.isScraped ?? false;
        const scrapCount = currentScrap?.scrapCount ?? 0;

        if (getCurrentUser()?.userId !== user.userId) return;

        try {
          const method = isScraped ? 'delete' : 'post';
          await api({
            url: `/scraps/spots/${spotId}`,
            method,
            headers: { Authorization: `Bearer ${token}` },
          });

          if (
            !tokenStorage.getToken() ||
            getCurrentUser()?.userId !== user.userId
          ) {
            return;
          }

          if (setSpotMarkers) {
            setSpotMarkers((prev) => {
              const updateMarkers = Array.isArray(prev) ? prev : [];
              return updateMarkers.map((marker) =>
                marker.spotId === spotId
                  ? { ...marker, isScraped: !marker.isScraped }
                  : marker,
              );
            });
          }

          set(scrapStateAtom, (prev) => ({
            ...prev,
            [spotId]: {
              isScraped: !isScraped,
              scrapCount: Math.max(0, scrapCount + (isScraped ? -1 : 1)),
            },
          }));

          // 선택된 Spot 업데이트
          if (selectedSpot && selectedSpot.spotId === spotId) {
            setSelectedSpot((prev) => ({
              ...prev,
              isScraped: !prev.isScraped,
            }));
          }
        } catch (err) {
          console.error('스크랩 실패:', err);
        }
      },
  );

  return { handleSpotScrap };
};
