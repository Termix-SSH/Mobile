FROM debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    openssh-server openssh-client libpam-google-authenticator python3 socat putty-tools oathtool ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /srv/www \
 && echo "hello from termix" > /srv/www/hello.txt
COPY gen.sh entry.sh algos.json /opt/termix/
RUN chmod +x /opt/termix/*.sh
ENTRYPOINT ["/opt/termix/entry.sh"]
