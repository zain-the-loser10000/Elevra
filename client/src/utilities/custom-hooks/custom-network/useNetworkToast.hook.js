/**
 * @file useNetworkToast.hook.js
 * @module utilities/custom-hooks/custom-network/useNetworkToast
 * @description Says so in a toast when the internet goes away, and again when it is back.
 */

import { useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { useToast } from '../../custom-components/toast/Toast.util';

const SETTLE = 1500;

export const useNetworkToast = () => {
  const toast = useToast();

  useEffect(() => {
    let online = true;
    let timer;
    const unsubscribe = NetInfo.addEventListener(
      ({ isConnected, isInternetReachable }) => {
        // Connected but not yet checked: wait for the answer.
        if (isConnected && isInternetReachable === null) return;
        const now = Boolean(isConnected && isInternetReachable);
        clearTimeout(timer);
        if (now === online) return;
        // A switch from Wi-Fi to mobile data drops out for a moment; only speak if it lasts.
        timer = setTimeout(() => {
          online = now;
          if (now) toast.success('Internet connection is restored.');
          else toast.error('Your internet seems to be offline.');
        }, SETTLE);
      },
    );
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [toast]);
};
