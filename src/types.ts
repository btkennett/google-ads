/**
 * Public types for @foundrynorth/google-ads.
 *
 * Spec types are the inputs to the mutate builders. They are intentionally
 * narrower than the upstream `google-ads-api` resource interfaces — the
 * builders translate them into the library's canonical shapes while filling
 * in defaults and field masks.
 */

/** Sandbox vs production mode. Controls which customer IDs are allowed. */
export type GoogleAdsMode = "sandbox" | "prod";

/**
 * Opaque branded string for a normalized 10-digit customer ID. Produced by
 * `normalizeCustomerId()`. Accepting a branded type at API boundaries
 * prevents callers from passing raw user input without normalization.
 */
export type GoogleAdsCustomerId = string & { readonly __brand: "GoogleAdsCustomerId" };

/**
 * Fully resolved configuration used by all client helpers. Built by
 * `readGoogleAdsEnv()` from env or explicit overrides.
 */
export interface GoogleAdsConfig {
  readonly developerToken: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly refreshToken: string;
  readonly mccCustomerId: GoogleAdsCustomerId;
  readonly loginCustomerId: GoogleAdsCustomerId;
  readonly mode: GoogleAdsMode;
  readonly activeCustomerId: GoogleAdsCustomerId;
  readonly sandboxAllowlist: readonly GoogleAdsCustomerId[];
}

// -------- Mutate spec types -----------------------------------------------

/** Maximal expression for bidding — matches library tagged-union semantics. */
export type BiddingStrategy =
  | { readonly kind: "manual_cpc"; readonly enhancedCpcEnabled?: boolean }
  | { readonly kind: "manual_cpm" }
  | { readonly kind: "maximize_clicks"; readonly cpcBidCeilingMicros?: number }
  | { readonly kind: "maximize_conversions"; readonly targetCpaMicros?: number }
  | { readonly kind: "maximize_conversion_value"; readonly targetRoas?: number }
  | { readonly kind: "target_cpa"; readonly targetCpaMicros: number }
  | { readonly kind: "target_roas"; readonly targetRoas: number }
  | { readonly kind: "target_spend"; readonly cpcBidCeilingMicros?: number };

export interface CampaignBudgetSpec {
  readonly resourceName?: string;
  readonly name: string;
  readonly amountMicros: number;
  readonly deliveryMethod?: "STANDARD" | "ACCELERATED";
  readonly explicitlyShared?: boolean;
}

export interface CampaignSpec {
  readonly resourceName?: string;
  readonly name: string;
  readonly advertisingChannelType:
    | "SEARCH"
    | "DISPLAY"
    | "SHOPPING"
    | "VIDEO"
    | "MULTI_CHANNEL"
    | "LOCAL"
    | "SMART"
    | "PERFORMANCE_MAX"
    | "LOCAL_SERVICES"
    | "DEMAND_GEN"
    | "TRAVEL";
  readonly status: "ENABLED" | "PAUSED";
  readonly campaignBudgetResourceName: string;
  readonly biddingStrategy: BiddingStrategy;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly networkSettings?: {
    readonly targetGoogleSearch?: boolean;
    readonly targetSearchNetwork?: boolean;
    readonly targetContentNetwork?: boolean;
    readonly targetPartnerSearchNetwork?: boolean;
  };
}

export interface AdGroupSpec {
  readonly resourceName?: string;
  readonly name: string;
  readonly campaignResourceName: string;
  readonly status: "ENABLED" | "PAUSED";
  readonly cpcBidMicros?: number;
  readonly type?:
    | "SEARCH_STANDARD"
    | "DISPLAY_STANDARD"
    | "SHOPPING_PRODUCT_ADS"
    | "VIDEO_BUMPER"
    | "VIDEO_TRUE_VIEW_IN_STREAM"
    | "VIDEO_TRUE_VIEW_IN_DISPLAY"
    | "SEARCH_DYNAMIC_ADS";
}

export type KeywordMatchType = "EXACT" | "PHRASE" | "BROAD";

export interface KeywordCriterionSpec {
  readonly resourceName?: string;
  readonly adGroupResourceName: string;
  readonly text: string;
  readonly matchType: KeywordMatchType;
  readonly status?: "ENABLED" | "PAUSED";
  readonly cpcBidMicros?: number;
}

export interface NegativeKeywordCriterionSpec {
  readonly resourceName?: string;
  readonly adGroupResourceName: string;
  readonly text: string;
  readonly matchType: KeywordMatchType;
}

export interface RsaAssetSpec {
  readonly text: string;
  /** 1–15 pin position; omit for unpinned. */
  readonly pinnedField?:
    | "HEADLINE_1"
    | "HEADLINE_2"
    | "HEADLINE_3"
    | "DESCRIPTION_1"
    | "DESCRIPTION_2";
}

export interface RsaAdSpec {
  readonly resourceName?: string;
  readonly adGroupResourceName: string;
  readonly status?: "ENABLED" | "PAUSED";
  readonly headlines: readonly RsaAssetSpec[];
  readonly descriptions: readonly RsaAssetSpec[];
  readonly finalUrls: readonly string[];
  readonly path1?: string;
  readonly path2?: string;
  readonly trackingUrlTemplate?: string;
}

export interface GeoTargetSpec {
  readonly resourceName?: string;
  readonly campaignResourceName: string;
  /** Google geo_target_constant ID, e.g. "1023191" (NYC). */
  readonly geoTargetConstantId: string;
  readonly negative?: boolean;
  readonly bidModifier?: number;
}

export interface LanguageTargetSpec {
  readonly resourceName?: string;
  readonly campaignResourceName: string;
  /** Google language_constant ID, e.g. "1000" (English). */
  readonly languageConstantId: string;
  readonly negative?: boolean;
}

export type DeviceType = "MOBILE" | "TABLET" | "DESKTOP" | "CONNECTED_TV" | "OTHER";

export interface DeviceModifierSpec {
  readonly resourceName?: string;
  readonly campaignResourceName: string;
  readonly device: DeviceType;
  /** 0.0–10.0 — 1.0 = no change. */
  readonly bidModifier: number;
}

export interface ConversionActionSpec {
  readonly resourceName?: string;
  readonly name: string;
  readonly category:
    | "DEFAULT"
    | "PAGE_VIEW"
    | "PURCHASE"
    | "SIGNUP"
    | "DOWNLOAD"
    | "ADD_TO_CART"
    | "BEGIN_CHECKOUT"
    | "SUBSCRIBE_PAID"
    | "PHONE_CALL_LEAD"
    | "IMPORTED_LEAD"
    | "SUBMIT_LEAD_FORM"
    | "BOOK_APPOINTMENT"
    | "REQUEST_QUOTE"
    | "GET_DIRECTIONS"
    | "OUTBOUND_CLICK"
    | "CONTACT"
    | "ENGAGEMENT"
    | "STORE_VISIT"
    | "STORE_SALE"
    | "QUALIFIED_LEAD"
    | "CONVERTED_LEAD";
  readonly type:
    | "AD_CALL"
    | "CLICK_TO_CALL"
    | "GOOGLE_PLAY_DOWNLOAD"
    | "GOOGLE_PLAY_IN_APP_PURCHASE"
    | "UPLOAD_CALLS"
    | "UPLOAD_CLICKS"
    | "WEBPAGE"
    | "WEBSITE_CALL";
  readonly status?: "ENABLED" | "REMOVED" | "HIDDEN";
  readonly valueSettings?: {
    readonly defaultValue?: number;
    readonly defaultCurrencyCode?: string;
    readonly alwaysUseDefaultValue?: boolean;
  };
  readonly clickThroughLookbackWindowDays?: number;
  readonly viewThroughLookbackWindowDays?: number;
  readonly countingType?: "ONE_PER_CLICK" | "MANY_PER_CLICK";
  readonly includeInConversionsMetric?: boolean;
  readonly primaryForGoal?: boolean;
}

/**
 * Link a campaign to customer-level conversion goals. Google Ads API v14+
 * removed the standalone `ConversionActionLink` entity; we emit the
 * replacement `CampaignConversionGoal` with the caller's campaign +
 * explicit `biddable` toggle. Category and origin must match the
 * conversion actions that should count toward the campaign goal.
 */
export interface ConversionActionLinkSpec {
  readonly resourceName?: string;
  readonly campaignResourceName: string;
  readonly category?: "DEFAULT" | "SUBMIT_LEAD_FORM";
  readonly origin?: "WEBSITE";
  readonly biddable?: boolean;
}

// -------- Execute types --------------------------------------------------

export interface ExecuteResult {
  readonly resourceNames: readonly string[];
  readonly durationMs: number;
  readonly attempts: number;
}

export interface ExecuteOptions {
  /**
   * Override the configured login_customer_id for a single request — useful
   * when the MCC has multiple nested child accounts.
   */
  readonly loginCustomerId?: string;
  /** Soft timeout for the *combined* retry loop in ms. Default 60s. */
  readonly timeoutMs?: number;
}

/** Enum-like discriminator for retry classification. */
export type GoogleAdsErrorCategory =
  | "AUTH"
  | "CONFIG"
  | "REQUEST"
  | "TRANSIENT"
  | "SANDBOX_VIOLATION"
  | "CIRCUIT_OPEN"
  | "UNKNOWN";

// Re-export the upstream types that callers need but shouldn't import directly
// from `google-ads-api` (keeps consumer import graphs stable on library upgrade).
export type { MutateOperation } from "google-ads-api";
