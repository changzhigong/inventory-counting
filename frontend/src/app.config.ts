export default defineAppConfig({
  pages: [
    'pages/login/index',
    'pages/warehouse/index',
    'pages/counting/index',
    'pages/report/index',
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#ffffff',
    navigationBarTitleText: '库存盘点',
    navigationBarTextStyle: 'black',
  },
})

function defineAppConfig(config: any) {
  return config
}
