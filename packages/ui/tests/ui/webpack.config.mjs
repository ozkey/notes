import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(here, "../..");

// Bundles the UI test harness (tests/ui/harness.tsx) into tests/ui/dist so
// that run.js can load it in a real browser via file:// — no dev server needed.
export default {
  mode: "development",
  entry: path.join(here, "harness.tsx"),
  output: {
    path: path.join(here, "dist"),
    filename: "bundle.js",
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js", ".jsx"],
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: "ts-loader",
        exclude: /node_modules/,
      },
      {
        test: /\.css$/,
        use: ["style-loader", "css-loader"],
      },
      {
        test: /\.(png|jpg|jpeg|gif|svg)$/i,
        type: "asset",
      },
    ],
  },
  devtool: false,
  stats: "errors-warnings",
};