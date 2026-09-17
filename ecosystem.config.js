module.exports = {
  apps : [{
    name: "walkinhotels-api",
    script: "./server.js",
    instances: "max", 
    exec_mode: "cluster",
    env: {
      NODE_ENV: "production",
    }
  }]
}