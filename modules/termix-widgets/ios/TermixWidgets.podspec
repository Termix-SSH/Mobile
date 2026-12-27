Pod::Spec.new do |s|
  s.name           = 'TermixWidgets'
  s.version        = '1.0.0'
  s.summary        = 'Bridges Termix host data to the iOS home-screen widgets.'
  s.description    = 'Writes the widget snapshot into the shared App Group container and reloads WidgetKit timelines.'
  s.author         = 'Termix'
  s.homepage       = 'https://github.com/Termix-SSH/Mobile'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: 'https://github.com/Termix-SSH/Mobile' }
  s.license        = { :type => 'MIT' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  # `widget/` belongs to the WidgetKit extension target, which the config plugin
  # creates. The plugin also adds `shared/` and `intents/` to it, and `intents/`
  # and `app/` to the app target.
  s.source_files = '*.{h,m,mm,swift,hpp,cpp}', 'shared/*.swift'
end
