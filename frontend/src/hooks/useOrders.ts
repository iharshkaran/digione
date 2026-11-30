import { useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setOrders } from "@/redux/orderSlice";
import type { AppDispatch } from "@/redux/store";
import api from "@/utils/axios";

export type OrderScope = "buyer" | "partner" | "admin";

const ORDER_ENDPOINTS: Record<OrderScope, string> = {
  buyer: "/api/order/mine",
  partner: "/api/order/partner",
  admin: "/api/order/all",
};

export function useOrders(scope: OrderScope) {
  const dispatch = useDispatch<AppDispatch>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    dispatch(setOrders([]));
    try {
      const { data } = await api.get(ORDER_ENDPOINTS[scope]);
      if (!data.success) throw new Error(data.message ?? "Could not load orders.");
      dispatch(setOrders(data.orders ?? []));
    } catch (requestError: any) {
      setError(requestError?.response?.data?.message ?? requestError?.message ?? "Could not load orders.");
      dispatch(setOrders([]));
    } finally {
      setLoading(false);
    }
  }, [dispatch, scope]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  return { loading, error, refetch: fetchOrders };
}
