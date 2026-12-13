// a branded type is a plain value at runtime, but typescript treats it as
// its own type. an id of one kind can't be passed where another is expected.
declare const brand: unique symbol;
export type Branded<Base, Name extends string> = Base & { readonly [brand]: Name };
