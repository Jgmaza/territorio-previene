# ops/qvac-fabric

Carpeta para correr **QVAC Fabric** en máquina del equipo (`qvac serve --openai`).

No commitear modelos ni `qvac.config.json` con rutas absolutas personales si exponen secretos. Guía completa:

→ [`docs/QVAC_FABRIC_LOCAL.md`](../../docs/QVAC_FABRIC_LOCAL.md)  
→ Despliegue PWA + Fabric: [`docs/DESPLIEGUE.md`](../../docs/DESPLIEGUE.md)

```bash
npm i -g @qvac/cli
qvac configure
qvac serve --openai
```
