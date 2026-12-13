/**
 * @file usePlayBilling.js
 * @module screens/profile-screens/profile-subscreens/usePlayBilling
 * @description Buying a plan inside the app with Google Play Billing. The server confirms every
 * purchase with Google before it counts, and acknowledges it.
 */

import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import {
  endConnection,
  fetchProducts,
  getAvailablePurchases,
  initConnection,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
} from 'react-native-iap';
import { request } from '../../../redux/util/Request.util';
import { useToast } from '../../../utilities/custom-components/toast/Toast.util';

export const PLAY = Platform.OS === 'android';

// The subscription ids in Play Console.
const SKUS = { monthly: 'elevra_monthly', yearly: 'elevra_yearly' };

const verify = purchase =>
  request('/subscription/google/verify', 'POST', {
    purchaseToken: purchase.purchaseToken,
  });

/** `onActive` runs once a purchase has turned Premium on. */
export const usePlayBilling = (userId, onActive) => {
  const toast = useToast();
  const [products, setProducts] = useState({});
  const [buying, setBuying] = useState(null);

  useEffect(() => {
    if (!PLAY) return;
    let open = true;

    const activate = async purchase => {
      if (purchase.purchaseState === 'pending') {
        toast.success(
          'Your payment is pending. Premium starts once it clears.',
        );
      } else {
        await verify(purchase);
        onActive();
      }
    };

    const bought = purchaseUpdatedListener(async purchase => {
      try {
        await activate(purchase);
      } catch (error) {
        toast.error(error.message);
      }
      setBuying(null);
    });
    const failed = purchaseErrorListener(error => {
      if (error.code !== 'user-cancelled') toast.error(error.message);
      setBuying(null);
    });

    (async () => {
      try {
        await initConnection();
        const list = await fetchProducts({
          skus: Object.values(SKUS),
          type: 'subs',
        });
        if (open) {
          setProducts(Object.fromEntries(list.map(item => [item.id, item])));
        }
        // A purchase the server never heard of, for example after the app was closed mid-way.
        const [owned] = await getAvailablePurchases();
        if (owned) await activate(owned);
      } catch {
        // No Play Store here, or the purchase belongs to another account: nothing to restore.
      }
    })();

    return () => {
      open = false;
      bought.remove();
      failed.remove();
      endConnection();
    };
  }, [onActive, toast]);

  const buy = useCallback(
    async plan => {
      const sku = SKUS[plan];
      const offer = products[sku]?.subscriptionOffers?.[0];
      if (!offer) {
        toast.error('This plan is not available on Google Play yet.');
        return;
      }
      setBuying(plan);
      try {
        await requestPurchase({
          type: 'subs',
          request: {
            google: {
              skus: [sku],
              subscriptionOffers: [
                { sku, offerToken: offer.offerTokenAndroid },
              ],
              obfuscatedAccountId: userId, // the server checks the buyer against this
            },
          },
        });
      } catch {
        setBuying(null); // the error listener has already said why
      }
    },
    [products, toast, userId],
  );

  const priceOf = plan => products[SKUS[plan]]?.displayPrice;

  return { buy, buying, priceOf };
};
