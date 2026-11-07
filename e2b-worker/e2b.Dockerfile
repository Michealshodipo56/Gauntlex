FROM e2bdev/base:latest

USER root

RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    build-essential \
    ca-certificates \
    cargo \
    curl \
    default-jdk-headless \
    golang-go \
    lua5.4 \
    nodejs \
    npm \
    perl \
    php-cli \
    python3 \
    python3-venv \
    ruby-full \
    rustc \
    sqlite3 \
    unzip \
  && /usr/bin/python3 -m venv /opt/gauntlex-python \
  && /opt/gauntlex-python/bin/pip install --no-cache-dir pytest==8.4.2 \
  && npm install --global html-validate postcss postcss-cli solc tsx typescript \
  && DART_VERSION="$(curl -fsSL https://storage.googleapis.com/dart-archive/channels/stable/release/latest/VERSION | python3 -c "import json,sys; print(json.load(sys.stdin)['version'])")" \
  && curl -fsSL "https://storage.googleapis.com/dart-archive/channels/stable/release/${DART_VERSION}/sdk/dartsdk-linux-x64-release.zip" -o /tmp/dart.zip \
  && unzip -q /tmp/dart.zip -d /opt \
  && ln -s /opt/dart-sdk/bin/dart /usr/local/bin/dart \
  && rm -rf /var/lib/apt/lists/* /tmp/dart.zip /root/.npm

RUN mkdir -p /home/user/submission /tmp/go-cache /tmp/cargo-target \
  && chown -R user:user /home/user/submission /tmp/go-cache /tmp/cargo-target

USER user
ENV PATH="/opt/gauntlex-python/bin:${PATH}"
WORKDIR /home/user/submission
