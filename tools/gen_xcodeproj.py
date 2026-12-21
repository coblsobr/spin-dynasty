#!/usr/bin/env python3
"""Writes ios/SpinDynasty.xcodeproj (project + shared scheme) for the iPhone app shell.

Kept as a generator so the project file stays small and readable: run it again after adding a Swift file.
The game itself is not part of the project: a build phase copies the repo's web/ folder into the app.
"""
import hashlib, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ios')
NAME = 'SpinDynasty'
BUNDLE_ID = 'com.spindynasty.app'
VERSION, BUILD = '1.4.0', '1'
SOURCES = ['AppDelegate.swift', 'GameViewController.swift']

def oid(*parts):  # stable 24-hex object ids
    return hashlib.md5('/'.join(parts).encode()).hexdigest()[:24].upper()

P = {k: oid(k) for k in ['project', 'main', 'group', 'products', 'target', 'app', 'plist', 'assets', 'src', 'fw', 'res',
                          'web', 'pcl', 'tcl', 'pdebug', 'prelease', 'tdebug', 'trelease']}
F = {s: (oid('file', s), oid('build', s)) for s in SOURCES + ['Assets.xcassets']}

COPY_WEB = ('set -e\\n'
            '# The game: the repo\'s web/ folder (already built by tools/build_web.mjs), played offline when the site\\n'
            '# can\'t be reached.\\n'
            'SRC=\\"$SRCROOT/../web\\"\\n'
            'DST=\\"$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/web\\"\\n'
            'mkdir -p \\"$DST\\"\\n'
            'rsync -a --delete --exclude \'.DS_Store\' \\"$SRC/\\" \\"$DST/\\"\\n')

common = {
    'ALWAYS_SEARCH_USER_PATHS': 'NO', 'CLANG_ENABLE_MODULES': 'YES', 'CLANG_ENABLE_OBJC_ARC': 'YES',
    'COPY_PHASE_STRIP': 'NO', 'ENABLE_STRICT_OBJC_MSGSEND': 'YES', 'GCC_NO_COMMON_BLOCKS': 'YES',
    'IPHONEOS_DEPLOYMENT_TARGET': '15.0', 'SDKROOT': 'iphoneos', 'SWIFT_VERSION': '5.0',
}
pdebug = {**common, 'DEBUG_INFORMATION_FORMAT': 'dwarf', 'ENABLE_TESTABILITY': 'YES', 'GCC_OPTIMIZATION_LEVEL': '0',
          'ONLY_ACTIVE_ARCH': 'YES', 'SWIFT_ACTIVE_COMPILATION_CONDITIONS': 'DEBUG', 'SWIFT_OPTIMIZATION_LEVEL': '"-Onone"'}
prelease = {**common, 'DEBUG_INFORMATION_FORMAT': '"dwarf-with-dsym"', 'SWIFT_COMPILATION_MODE': 'wholemodule',
            'SWIFT_OPTIMIZATION_LEVEL': '"-O"', 'VALIDATE_PRODUCT': 'YES'}
target = {
    'ASSETCATALOG_COMPILER_APPICON_NAME': 'AppIcon', 'CODE_SIGN_STYLE': 'Automatic',
    'CURRENT_PROJECT_VERSION': BUILD, 'DEVELOPMENT_TEAM': '""', 'ENABLE_USER_SCRIPT_SANDBOXING': 'NO',
    'GENERATE_INFOPLIST_FILE': 'NO', 'INFOPLIST_FILE': f'{NAME}/Info.plist',
    'LD_RUNPATH_SEARCH_PATHS': '"$(inherited) @executable_path/Frameworks"', 'MARKETING_VERSION': VERSION,
    'PRODUCT_BUNDLE_IDENTIFIER': BUNDLE_ID, 'PRODUCT_NAME': '"$(TARGET_NAME)"', 'SWIFT_EMIT_LOC_STRINGS': 'NO',
    'TARGETED_DEVICE_FAMILY': '1',
}

def settings(d):
    return ''.join(f'\t\t\t\t{k} = {v};\n' for k, v in sorted(d.items()))

def config(i, name, d):
    return f'\t\t{i} /* {name} */ = {{\n\t\t\tisa = XCBuildConfiguration;\n\t\t\tbuildSettings = {{\n{settings(d)}\t\t\t}};\n\t\t\tname = {name};\n\t\t}};\n'

src_files = ''.join(f'\t\t{F[s][0]} /* {s} */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = {s}; sourceTree = "<group>"; }};\n' for s in SOURCES)
pbx = f'''// !$*UTF8*$!
{{
	archiveVersion = 1;
	classes = {{
	}};
	objectVersion = 56;
	objects = {{

/* Begin PBXBuildFile section */
{''.join(f"		{F[s][1]} /* {s} in Sources */ = {{isa = PBXBuildFile; fileRef = {F[s][0]} /* {s} */; }};" + chr(10) for s in SOURCES)}		{F['Assets.xcassets'][1]} /* Assets.xcassets in Resources */ = {{isa = PBXBuildFile; fileRef = {F['Assets.xcassets'][0]} /* Assets.xcassets */; }};
/* End PBXBuildFile section */

/* Begin PBXFileReference section */
		{P['app']} /* {NAME}.app */ = {{isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = {NAME}.app; sourceTree = BUILT_PRODUCTS_DIR; }};
{src_files}		{F['Assets.xcassets'][0]} /* Assets.xcassets */ = {{isa = PBXFileReference; lastKnownFileType = folder.assetcatalog; path = Assets.xcassets; sourceTree = "<group>"; }};
		{P['plist']} /* Info.plist */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; }};
/* End PBXFileReference section */

/* Begin PBXFrameworksBuildPhase section */
		{P['fw']} /* Frameworks */ = {{
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXGroup section */
		{P['main']} = {{
			isa = PBXGroup;
			children = (
				{P['group']} /* {NAME} */,
				{P['products']} /* Products */,
			);
			sourceTree = "<group>";
		}};
		{P['group']} /* {NAME} */ = {{
			isa = PBXGroup;
			children = (
{''.join(f"				{F[s][0]} /* {s} */," + chr(10) for s in SOURCES)}				{F['Assets.xcassets'][0]} /* Assets.xcassets */,
				{P['plist']} /* Info.plist */,
			);
			path = {NAME};
			sourceTree = "<group>";
		}};
		{P['products']} /* Products */ = {{
			isa = PBXGroup;
			children = (
				{P['app']} /* {NAME}.app */,
			);
			name = Products;
			sourceTree = "<group>";
		}};
/* End PBXGroup section */

/* Begin PBXNativeTarget section */
		{P['target']} /* {NAME} */ = {{
			isa = PBXNativeTarget;
			buildConfigurationList = {P['tcl']} /* Build configuration list for PBXNativeTarget "{NAME}" */;
			buildPhases = (
				{P['src']} /* Sources */,
				{P['fw']} /* Frameworks */,
				{P['res']} /* Resources */,
				{P['web']} /* Copy game */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = {NAME};
			productName = {NAME};
			productReference = {P['app']} /* {NAME}.app */;
			productType = "com.apple.product-type.application";
		}};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		{P['project']} /* Project object */ = {{
			isa = PBXProject;
			attributes = {{
				BuildIndependentTargetsInParallel = 1;
				LastSwiftUpdateCheck = 1500;
				LastUpgradeCheck = 1500;
				TargetAttributes = {{
					{P['target']} = {{
						CreatedOnToolsVersion = 15.0;
					}};
				}};
			}};
			buildConfigurationList = {P['pcl']} /* Build configuration list for PBXProject "{NAME}" */;
			compatibilityVersion = "Xcode 14.0";
			developmentRegion = en;
			hasScannedForEncodings = 0;
			knownRegions = (
				en,
				Base,
			);
			mainGroup = {P['main']};
			productRefGroup = {P['products']} /* Products */;
			projectDirPath = "";
			projectRoot = "";
			targets = (
				{P['target']} /* {NAME} */,
			);
		}};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
		{P['res']} /* Resources */ = {{
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
				{F['Assets.xcassets'][1]} /* Assets.xcassets in Resources */,
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXResourcesBuildPhase section */

/* Begin PBXShellScriptBuildPhase section */
		{P['web']} /* Copy game */ = {{
			isa = PBXShellScriptBuildPhase;
			alwaysOutOfDate = 1;
			buildActionMask = 2147483647;
			files = (
			);
			inputFileListPaths = (
			);
			inputPaths = (
			);
			name = "Copy game";
			outputFileListPaths = (
			);
			outputPaths = (
			);
			runOnlyForDeploymentPostprocessing = 0;
			shellPath = /bin/sh;
			shellScript = "{COPY_WEB}";
		}};
/* End PBXShellScriptBuildPhase section */

/* Begin PBXSourcesBuildPhase section */
		{P['src']} /* Sources */ = {{
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
{''.join(f"				{F[s][1]} /* {s} in Sources */," + chr(10) for s in SOURCES)}			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXSourcesBuildPhase section */

/* Begin XCBuildConfiguration section */
{config(P['pdebug'], 'Debug', pdebug)}{config(P['prelease'], 'Release', prelease)}{config(P['tdebug'], 'Debug', target)}{config(P['trelease'], 'Release', target)}/* End XCBuildConfiguration section */

/* Begin XCConfigurationList section */
		{P['pcl']} /* Build configuration list for PBXProject "{NAME}" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{P['pdebug']} /* Debug */,
				{P['prelease']} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
		{P['tcl']} /* Build configuration list for PBXNativeTarget "{NAME}" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{P['tdebug']} /* Debug */,
				{P['trelease']} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
/* End XCConfigurationList section */
	}};
	rootObject = {P['project']} /* Project object */;
}}
'''

ref = f'''<BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "{P['target']}"
               BuildableName = "{NAME}.app"
               BlueprintName = "{NAME}"
               ReferencedContainer = "container:{NAME}.xcodeproj">
            </BuildableReference>'''
scheme = f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "1500"
   version = "1.7">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            {ref}
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES">
   </TestAction>
   <LaunchAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         {ref}
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         {ref}
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
'''

proj = os.path.join(ROOT, f'{NAME}.xcodeproj')
os.makedirs(os.path.join(proj, 'xcshareddata', 'xcschemes'), exist_ok=True)
with open(os.path.join(proj, 'project.pbxproj'), 'w') as f:
    f.write(pbx)
with open(os.path.join(proj, 'xcshareddata', 'xcschemes', f'{NAME}.xcscheme'), 'w') as f:
    f.write(scheme)
print('wrote', proj)
