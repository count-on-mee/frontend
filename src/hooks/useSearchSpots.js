import { useCallback, useEffect, useRef } from 'react';
import { useSetRecoilState } from 'recoil';
import api from '../utils/axiosInstance';
import { tokenStorage } from '../utils/tokenStorage';
import markersAtom from '../recoil/spotMarkers';
import scrapStateAtom from '../recoil/scrapState';

export default function useSearchSpots(trackRequests = false) {
  const setMarkers = useSetRecoilState(markersAtom);
  const setScrapState = useSetRecoilState(scrapStateAtom);
  const activeRequest = useRef(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  return useCallback(
    async function handleSearch(center, zoom) {
      const token = tokenStorage.getToken();
      const controller = trackRequests ? new AbortController() : null;
      if (controller) {
        activeRequest.current?.abort();
        activeRequest.current = controller;
      }

      try {
        const response = await api.get('/spots', {
          params: { lat: center.lat, lng: center.lng, zoom },
          validateStatus: () => true,
          signal: controller?.signal,
        });

        if (controller?.signal.aborted) return;
        if (trackRequests && token !== tokenStorage.getToken()) return;

        const data = response.data;

        setMarkers(
          data.map((place) => ({
            spotId: place.spotId,
            position: new naver.maps.LatLng(
              place.location.lat,
              place.location.lng,
            ),
            name: place.name,
            address: place.address,
            imgUrls: place.imgUrls,
            businessHours: place.businessHours,
            isOpen: place.isOpen,
            isScraped: place.isScraped,
            categories: place.categories,
            localScrapedCount: place.scrapedCount,
          })),
        );

        const initialScrap = data.reduce((acc, place) => {
          acc[place.spotId] = {
            isScraped: place.isScraped,
            scrapCount: place.scrapedCount,
          };
          return acc;
        }, {});
        setScrapState(initialScrap);
      } catch (error) {
        if (controller?.signal.aborted) return;
        console.error('Search error:', error);
      }
    },
    [setMarkers, setScrapState, trackRequests],
  );
}
