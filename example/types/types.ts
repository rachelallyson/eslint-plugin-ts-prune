// This type is used in index.ts
export type usedType = {
  id: number;
  name: string;
};

// This type is not used anywhere
export type unusedType = {
  description: string;
  createdAt: Date;
};

// This interface is not used anywhere
export interface UnusedInterface {
  method(): void;
  property: string;
}

// This enum is not used anywhere
export enum UnusedEnum {
  OPTION_1 = 'option1',
  OPTION_2 = 'option2',
}

// Type in a namespace
export namespace API {
  export type Response = {
    success: boolean;
    data: unknown;
  };
}