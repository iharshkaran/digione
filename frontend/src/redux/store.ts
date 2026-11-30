import { configureStore } from "@reduxjs/toolkit";

import userReducer from "./userSlice";
import partnerReducer from "./partnerSlice"
import publicProductReducer
    from "./publicProductSlice";

import publicPartnerReducer
    from "./publicPartnerSlice";

import orderReducer from "./orderSlice"
import cartReducer from "./cartSlice";
export const store = configureStore({

    reducer:{

        user:userReducer
        ,
        partner: partnerReducer,

        publicProducts:
            publicProductReducer,

        publicPartners:
            publicPartnerReducer,

        orders: orderReducer,
        cart: cartReducer,
    }

});

store.subscribe(() => {
    try {
        if (window.localStorage.getItem("sellora-cart-persistence") === "false") {
            window.localStorage.removeItem("sellora-cart");
        } else {
            window.localStorage.setItem("sellora-cart", JSON.stringify(store.getState().cart.items));
        }
    } catch {
        // Keep cart operations available during this session if browser storage is blocked.
    }
});



export type RootState = ReturnType<
typeof store.getState
>;


export type AppDispatch = typeof store.dispatch;
