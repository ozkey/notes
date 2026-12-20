import path from "path";
import { fileURLToPath } from "url";
import HtmlWebpackPlugin from "html-webpack-plugin";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Webpack config for the E2E fixture harness. Serves the standalone Editor
// page used by the Playwright tests in ../specs on port 3100.
export default {
  mode: "development",
  entry: "./e2e/fixture/fixture.tsx",
  output: {
    path: path.resolve("e2e-fixture-dist"),
    filename: "fixture.js",
  },
  resolve: {
    extensions: [".ts", ".tsx", ".js", ".jsx"],
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: {
          loader: "ts-loader",
          options: {
            configFile: path.resolve(__dirname, "../tsconfig.json"),
          },
        },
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
  plugins: [
    new HtmlWebpackPlugin({
      template: "./e2e/fixture/index.html",
    }),
  ],
  devServer: {
    port: 3100,
    host: "127.0.0.1",
    open: false,
    hot: false,
    liveReload: false,
    historyApiFallback: true,
  },
};