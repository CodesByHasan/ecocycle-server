export const USER_ROLES = {
  CUSTOMER: 'CUSTOMER',
  OPERATOR: 'OPERATOR',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const USER_STATUSES = {
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE',
} as const;
export type UserStatus = (typeof USER_STATUSES)[keyof typeof USER_STATUSES];
