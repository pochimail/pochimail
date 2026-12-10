declare module "*.png" {
  const url: string;
  export default url;
}

declare module "*.png?inline" {
  const dataUri: string;
  export default dataUri;
}
