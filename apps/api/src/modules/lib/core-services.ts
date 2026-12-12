/**
 * The only way modules touch core state.
 *
 * Modules never import `core/` and never write orders, farmers or money. The
 * server injects these functions; core validates every transition (409 on an
 * invalid one). Structurally typed so the module tests need no core code.
 */

export type CoreOrderActions = {
  /** Moves the order to `pickup_scheduled`; core owns the transition. */
  schedulePickup(input: {
    orderId: string;
    deliveryId: string;
    pickupAt: string;
    provider: string;
    route: string;
  }): Promise<void>;

  /** Sets the confirmed weight and moves the order to `picked_up`. */
  markPickedUp(input: {
    orderId: string;
    checkId: string;
    confirmedQtyG: number;
  }): Promise<void>;
};

export type CoreFarmerActions = {
  /** Gives the verified badge after a CNIC check or field visit. */
  verify(input: {
    farmerId: string;
    verifiedBy: string;
    method: 'cnic_check' | 'field_visit';
    notes?: string;
  }): Promise<void>;
};

/** Signs a private-bucket object key (R2/S3) into a short-lived URL. */
export type PhotoSigner = {
  sign(key: string): Promise<string>;
};
