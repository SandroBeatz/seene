/** Service entity — public barrel. */
export { SERVICE_TEMPLATES, type ServiceTemplate } from './config/templates';
export { TAG_SUGGESTIONS, tagSuggestions } from './config/tags';
export {
  PRICE_TYPES,
  DURATION_TYPES,
  MAX_TAGS,
  asPriceType,
  asDurationType,
  servicePriceLabel,
  serviceDurationLabel,
  normalizeTag,
  addTag,
  type PriceType,
  type DurationType,
} from './lib/pricing';
export {
  serviceKeys,
  useServicesQuery,
  useCreateServiceMutation,
  useUpdateServiceMutation,
  useArchiveServiceMutation,
  useReorderServicesMutation,
} from './model/queries';
export type {
  Service,
  ServiceWithCategory,
  ServiceCategoryRef,
  CreateServiceDto,
  UpdateServiceDto,
} from './model/types';
