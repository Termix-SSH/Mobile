FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0
RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    openssh-server openssh-client libpam-google-authenticator python3 socat putty-tools oathtool ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /srv/www \
 && echo "hello from termix" > /srv/www/hello.txt
COPY gen.sh entry.sh algos.json /opt/termix/
RUN chmod +x /opt/termix/*.sh
ENTRYPOINT ["/opt/termix/entry.sh"]
