/**
 * ConversionAction builder.
 *
 * Conversion actions describe what counts as a conversion (purchase,
 * lead, page view, etc.). They are customer-scoped — distinct from the
 * per-campaign `ConversionActionLink` that links a campaign to an action.
 */

import { enums, type MutateOperation, type resources } from "google-ads-api";
import type { ConversionActionSpec } from "../types.js";

const CATEGORY: Record<ConversionActionSpec["category"], number> = {
  DEFAULT: enums.ConversionActionCategory.DEFAULT,
  PAGE_VIEW: enums.ConversionActionCategory.PAGE_VIEW,
  PURCHASE: enums.ConversionActionCategory.PURCHASE,
  SIGNUP: enums.ConversionActionCategory.SIGNUP,
  DOWNLOAD: enums.ConversionActionCategory.DOWNLOAD,
  ADD_TO_CART: enums.ConversionActionCategory.ADD_TO_CART,
  BEGIN_CHECKOUT: enums.ConversionActionCategory.BEGIN_CHECKOUT,
  SUBSCRIBE_PAID: enums.ConversionActionCategory.SUBSCRIBE_PAID,
  PHONE_CALL_LEAD: enums.ConversionActionCategory.PHONE_CALL_LEAD,
  IMPORTED_LEAD: enums.ConversionActionCategory.IMPORTED_LEAD,
  SUBMIT_LEAD_FORM: enums.ConversionActionCategory.SUBMIT_LEAD_FORM,
  BOOK_APPOINTMENT: enums.ConversionActionCategory.BOOK_APPOINTMENT,
  REQUEST_QUOTE: enums.ConversionActionCategory.REQUEST_QUOTE,
  GET_DIRECTIONS: enums.ConversionActionCategory.GET_DIRECTIONS,
  OUTBOUND_CLICK: enums.ConversionActionCategory.OUTBOUND_CLICK,
  CONTACT: enums.ConversionActionCategory.CONTACT,
  ENGAGEMENT: enums.ConversionActionCategory.ENGAGEMENT,
  STORE_VISIT: enums.ConversionActionCategory.STORE_VISIT,
  STORE_SALE: enums.ConversionActionCategory.STORE_SALE,
  QUALIFIED_LEAD: enums.ConversionActionCategory.QUALIFIED_LEAD,
  CONVERTED_LEAD: enums.ConversionActionCategory.CONVERTED_LEAD,
};

const TYPE: Record<ConversionActionSpec["type"], number> = {
  AD_CALL: enums.ConversionActionType.AD_CALL,
  CLICK_TO_CALL: enums.ConversionActionType.CLICK_TO_CALL,
  GOOGLE_PLAY_DOWNLOAD: enums.ConversionActionType.GOOGLE_PLAY_DOWNLOAD,
  GOOGLE_PLAY_IN_APP_PURCHASE: enums.ConversionActionType.GOOGLE_PLAY_IN_APP_PURCHASE,
  UPLOAD_CALLS: enums.ConversionActionType.UPLOAD_CALLS,
  UPLOAD_CLICKS: enums.ConversionActionType.UPLOAD_CLICKS,
  WEBPAGE: enums.ConversionActionType.WEBPAGE,
  WEBSITE_CALL: enums.ConversionActionType.WEBSITE_CALL,
};

const STATUS: Record<NonNullable<ConversionActionSpec["status"]>, number> = {
  ENABLED: enums.ConversionActionStatus.ENABLED,
  REMOVED: enums.ConversionActionStatus.REMOVED,
  HIDDEN: enums.ConversionActionStatus.HIDDEN,
};

const COUNTING: Record<NonNullable<ConversionActionSpec["countingType"]>, number> = {
  ONE_PER_CLICK: enums.ConversionActionCountingType.ONE_PER_CLICK,
  MANY_PER_CLICK: enums.ConversionActionCountingType.MANY_PER_CLICK,
};

export function buildConversionActionMutate(
  spec: ConversionActionSpec,
): MutateOperation<resources.IConversionAction> {
  const resource: resources.IConversionAction = {
    resource_name: spec.resourceName ?? null,
    name: spec.name,
    category: CATEGORY[spec.category],
    type: TYPE[spec.type],
  };
  if (spec.status !== undefined) resource.status = STATUS[spec.status];
  if (spec.clickThroughLookbackWindowDays !== undefined) {
    resource.click_through_lookback_window_days = spec.clickThroughLookbackWindowDays;
  }
  if (spec.viewThroughLookbackWindowDays !== undefined) {
    resource.view_through_lookback_window_days = spec.viewThroughLookbackWindowDays;
  }
  if (spec.countingType !== undefined) {
    resource.counting_type = COUNTING[spec.countingType];
  }
  if (spec.includeInConversionsMetric !== undefined) {
    resource.include_in_conversions_metric = spec.includeInConversionsMetric;
  }
  if (spec.primaryForGoal !== undefined) {
    resource.primary_for_goal = spec.primaryForGoal;
  }
  if (spec.valueSettings) {
    resource.value_settings = {
      default_value: spec.valueSettings.defaultValue,
      default_currency_code: spec.valueSettings.defaultCurrencyCode,
      always_use_default_value: spec.valueSettings.alwaysUseDefaultValue ?? false,
    };
  }

  return { entity: "conversion_action", operation: "create", resource };
}

export function buildConversionActionRemoveMutate(
  resourceName: string,
): MutateOperation<resources.IConversionAction> {
  return {
    entity: "conversion_action",
    operation: "remove",
    resource: { resource_name: resourceName },
  };
}
