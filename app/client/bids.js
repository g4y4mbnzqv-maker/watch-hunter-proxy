"use client";

import { createContext, useContext } from "react";

// Your bid log, shared by every listing panel and the Bid log tool:
// { bids, setBids }, or null outside the app page
export const BidsContext = createContext(null);
export const useBids = () => useContext(BidsContext);
