# MODOSU

感情を元に戻すためのセルフケアアプリMVPです。

## ローカル起動

```bash
npm install
npx expo start
```

## iPhoneで確認する

1. iPhoneにExpo Goをインストールします。
2. PCとiPhoneを同じWi-Fiに接続します。
3. このフォルダで以下を実行します。

```bash
npx expo start --host lan
```

4. 表示されたQRコードをiPhoneのカメラ、またはExpo Goで読み取ります。

同じWi-Fiで接続できない場合は、以下を使います。

```bash
npx expo start --tunnel
```

## 注意

このMVPはローカル保存を前提にしています。本文を外部送信しない設計です。
