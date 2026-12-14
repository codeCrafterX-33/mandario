Pod::Spec.new do |s|
  s.name             = 'MandarioGlass'
  s.version          = '1.0.0'
  s.summary          = 'System Liquid Glass material for the Mandario tab bar'
  s.license          = { :type => 'Proprietary' }
  s.author           = 'Mandario'
  s.homepage         = 'https://mandario.joincampusly.tech'
  s.source           = { :path => '.' }
  s.platforms        = { :ios => '15.1' }
  s.swift_version    = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files     = '**/*.swift'
end
