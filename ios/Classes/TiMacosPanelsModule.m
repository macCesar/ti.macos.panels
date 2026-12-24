/**
 * ti.macos.panels
 *
 * Created by César Estrada
 * Copyright (c) 2026 César Estrada. All rights reserved.
 */

#import "TiMacosPanelsModule.h"
#import "KrollCallback.h"
#import "TiBase.h"
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

static NSString *const TFPPanelOpen = @"open";
static NSString *const TFPPanelSave = @"save";

static NSString *const TFPCodeNotSupported = @"ERR_NOT_SUPPORTED_PLATFORM";
static NSString *const TFPCodeInvalidOptions = @"ERR_INVALID_OPTIONS";
static NSString *const TFPCodePanelUnavailable = @"ERR_PANEL_UNAVAILABLE";
static NSString *const TFPCodeUserCancelled = @"ERR_USER_CANCELLED";
static NSString *const TFPCodeNoSelection = @"ERR_NO_SELECTION";
static NSString *const TFPCodeInvalidStartDirectory = @"ERR_INVALID_START_DIRECTORY";

// AppKit panels are discovered at runtime in Catalyst. Keep their method
// signatures visible to the compiler without linking AppKit on iOS.
@protocol TFPPanel <NSObject>
+ (instancetype)openPanel;
+ (instancetype)savePanel;
@property (copy) NSString *title;
@property (copy) NSString *prompt;
@property (copy) NSURL *directoryURL;
@property BOOL showsHiddenFiles;
@property BOOL canCreateDirectories;
@property (copy) NSArray<UTType *> *allowedContentTypes;
@property BOOL resolvesAliases;
@property BOOL canChooseFiles;
@property BOOL canChooseDirectories;
@property BOOL allowsMultipleSelection;
@property (copy) NSString *nameFieldStringValue;
@property (readonly) NSURL *URL;
@property (readonly) NSArray<NSURL *> *URLs;
- (NSInteger)runModal;
@end

@implementation TiMacosPanelsModule

#pragma mark Internal

// This is generated for your module, please do not change it
- (id)moduleGUID
{
  return @"18254a0c-de55-48b9-8e00-e881d4466d9e";
}

// This is generated for your module, please do not change it
- (NSString *)moduleId
{
  return @"ti.macos.panels";
}

#pragma mark Lifecycle

- (void)startup
{
  [super startup];
  DebugLog(@"[DEBUG] %@ loaded", self);
}

#pragma mark Helpers

- (KrollCallback *)callbackFromArgs:(id)args
{
  if ([args isKindOfClass:[KrollCallback class]]) {
    return (KrollCallback *)args;
  }

  if (![args isKindOfClass:[NSArray class]]) {
    return nil;
  }

  for (id entry in (NSArray *)args) {
    if ([entry isKindOfClass:[KrollCallback class]]) {
      return (KrollCallback *)entry;
    }
  }

  return nil;
}

- (id)rawOptionsFromArgs:(id)args
{
  id first = [args isKindOfClass:NSArray.class] ? [args firstObject] : args;
  if (!first || first == NSNull.null || [first isKindOfClass:KrollCallback.class]) {
    return @{};
  }
  if (![first isKindOfClass:NSDictionary.class]) {
    return first; // Report malformed options through the shared validation path.
  }
  NSMutableDictionary *options = [first mutableCopy];
  [options removeObjectsForKeys:[options allKeysForObject:NSNull.null]];
  return options;
}

#pragma mark Results

- (NSDictionary *)resultForSelection:(NSString *)selection paths:(NSArray<NSString *> *)paths code:(NSString *)code message:(NSString *)message
{
  NSString *path = paths.count == 1 ? paths.firstObject : nil;
  BOOL cancelled = [code isEqualToString:TFPCodeUserCancelled] || [code isEqualToString:TFPCodeNoSelection];
  id null = [NSNull null];
  return @{
    @"success" : code ? @NO : @YES,
    @"cancelled" : @(cancelled),
    @"canceled" : @(cancelled),
    @"code" : code ?: null,
    @"message" : message ?: null,
    @"panel" : [selection isEqualToString:TFPPanelSave] ? TFPPanelSave : TFPPanelOpen,
    @"selectionType" : selection,
    @"path" : path ?: null,
    @"paths" : paths ?: @[],
    @"fileName" : path.lastPathComponent.length ? path.lastPathComponent : null,
    @"extension" : path.pathExtension.length ? path.pathExtension : null
  };
}

#pragma mark Options

static NSString *trimmed(NSString *value)
{
  return [value stringByTrimmingCharactersInSet:NSCharacterSet.whitespaceAndNewlineCharacterSet];
}

static NSString *validateOptions(NSDictionary *options)
{
  if (![options isKindOfClass:NSDictionary.class]) {
    return @"Options must be an object.";
  }
  for (NSString *key in @[ @"title", @"prompt", @"directoryURL", @"defaultName", @"defaultExtension" ]) {
    id value = options[key];
    if (value && ![value isKindOfClass:NSString.class]) {
      return [NSString stringWithFormat:@"Option '%@' must be a string.", key];
    }
  }
  for (NSString *key in @[ @"showHiddenFiles", @"canCreateDirectories", @"resolvesAliases", @"allowMultiple" ]) {
    id value = options[key];
    // Preserve the numeric 0/1 values accepted by earlier versions.
    if (value && (![value isKindOfClass:NSNumber.class] || (![value isEqual:@YES] && ![value isEqual:@NO]))) {
      return [NSString stringWithFormat:@"Option '%@' must be a boolean.", key];
    }
  }
  for (NSString *key in @[ @"allowedExtensions", @"allowedContentTypes" ]) {
    id value = options[key];
    if (!value) {
      continue;
    }
    if (![value isKindOfClass:NSArray.class] && ![value isKindOfClass:NSString.class]) {
      return [NSString stringWithFormat:@"Option '%@' must be a string or string array.", key];
    }
    for (id item in [value isKindOfClass:NSArray.class] ? value : @[ value ]) {
      if (![item isKindOfClass:NSString.class] || !trimmed(item).length) {
        return [NSString stringWithFormat:@"Option '%@' must contain only nonempty strings.", key];
      }
    }
  }
  return nil;
}

static NSArray<UTType *> *resolveTypes(id values, BOOL extensions)
{
  NSMutableArray *types = [NSMutableArray array];
  if (!values) {
    return types;
  }
  for (NSString *item in [values isKindOfClass:NSArray.class] ? values : @[ values ]) {
    NSString *value = trimmed(item);
    if (extensions && [value hasPrefix:@"."]) {
      value = [value substringFromIndex:1];
    }
    if (!value.length || [value hasPrefix:@"."] || [value containsString:@"/"]) {
      continue;
    }
    UTType *type = extensions ? [UTType typeWithFilenameExtension:value] : [UTType typeWithIdentifier:value];
    if (type) {
      [types addObject:type];
    }
  }
  return types;
}

#pragma mark Native panels

- (id<TFPPanel>)createPanelForSaving:(BOOL)saving
{
  Class<TFPPanel> factory = NSClassFromString(saving ? @"NSSavePanel" : @"NSOpenPanel");
  if (![factory respondsToSelector:saving ? @selector(savePanel) : @selector(openPanel)]) {
    return nil;
  }
  return saving ? [factory savePanel] : [factory openPanel];
}

- (NSDictionary *)runPanelForSelection:(NSString *)selection options:(NSDictionary *)options
{
#if !TARGET_OS_MACCATALYST
  return [self resultForSelection:selection paths:nil code:TFPCodeNotSupported message:@"This method is only supported on Mac Catalyst."];
#else
  BOOL saving = [selection isEqualToString:TFPPanelSave];
  NSString *directory = trimmed(options[@"directoryURL"]);
  BOOL isDirectory = NO;
  if (directory.length && (![[NSFileManager defaultManager] fileExistsAtPath:directory isDirectory:&isDirectory] || !isDirectory)) {
    return [self resultForSelection:selection paths:nil code:TFPCodeInvalidStartDirectory message:@"Option 'directoryURL' must point to an existing directory path."];
  }

  id extensions = saving ? options[@"defaultExtension"] : options[@"allowedExtensions"];
  NSArray *types = resolveTypes(options[@"allowedContentTypes"], NO);
  if (!types.count && extensions) {
    types = resolveTypes(extensions, YES);
  }
  if (!types.count && (options[@"allowedContentTypes"] || extensions)) {
    return [self resultForSelection:selection paths:nil code:TFPCodeInvalidOptions message:@"No usable file type or extension was provided."];
  }

  id<TFPPanel> panel = [self createPanelForSaving:saving];
  if (![panel respondsToSelector:@selector(runModal)] || (types.count && ![panel respondsToSelector:@selector(setAllowedContentTypes:)])) {
    return [self resultForSelection:selection paths:nil code:TFPCodePanelUnavailable message:@"The requested panel or file filter is unavailable."];
  }

  NSString *title = trimmed(options[@"title"]);
  NSString *prompt = trimmed(options[@"prompt"]);
  if (title.length) {
    panel.title = title;
  }
  if (prompt.length) {
    panel.prompt = prompt;
  }
  if (directory.length) {
    panel.directoryURL = [NSURL fileURLWithPath:directory isDirectory:YES];
  }
  if (options[@"showHiddenFiles"]) {
    panel.showsHiddenFiles = [options[@"showHiddenFiles"] boolValue];
  }
  if (options[@"canCreateDirectories"]) {
    panel.canCreateDirectories = [options[@"canCreateDirectories"] boolValue];
  }
  if (types.count) {
    panel.allowedContentTypes = types;
  }
  if (saving) {
    NSString *name = trimmed(options[@"defaultName"]);
    if (name.length) {
      panel.nameFieldStringValue = name;
    }
  } else {
    BOOL folder = [selection isEqualToString:@"folder"];
    panel.canChooseFiles = !folder;
    panel.canChooseDirectories = folder;
    panel.resolvesAliases = !options[@"resolvesAliases"] || [options[@"resolvesAliases"] boolValue];
    panel.allowsMultipleSelection = [selection isEqualToString:@"documents"] || ([selection isEqualToString:@"files"] && (!options[@"allowMultiple"] || [options[@"allowMultiple"] boolValue]));
  }

  if ([panel runModal] != 1) { // NSModalResponseOK
    return [self resultForSelection:selection paths:nil code:TFPCodeUserCancelled message:@"User cancelled the panel."];
  }
  NSURL *destination = saving ? panel.URL : nil;
  NSArray *urls = saving ? (destination ? @[ destination ] : @[]) : panel.URLs;
  NSMutableArray *paths = [NSMutableArray array];
  for (NSURL *url in urls) {
    if (url.path.length) {
      [paths addObject:url.path];
    }
  }
  if (!paths.count) {
    return [self resultForSelection:selection paths:nil code:TFPCodeNoSelection message:saving ? @"No save path was selected." : @"No file or folder was selected."];
  }
  return [self resultForSelection:selection paths:paths code:nil message:nil];
#endif
}

#pragma mark Titanium bridge

- (id)select:(NSString *)selection args:(id)args
{
  KrollCallback *callback = [self callbackFromArgs:args];
  id raw = [self rawOptionsFromArgs:args];
  NSDictionary * (^execute)(void) = ^{
    NSString *error = validateOptions(raw);
    if (error) {
      return [self resultForSelection:selection paths:nil code:TFPCodeInvalidOptions message:error];
    }
    return [self runPanelForSelection:selection options:raw];
  };

  if (callback) {
    dispatch_async(dispatch_get_main_queue(), ^{
      [callback callAsync:@[ execute() ] thisObject:nil];
    });
    return nil;
  }
  if (NSThread.isMainThread) {
    return execute();
  }
  __block NSDictionary *result;
  TiThreadPerformOnMainThread(^{
    result = execute();
  },
      YES);
  return result;
}

#pragma mark Public APIs

- (id)pickFolder:(id)args
{
  return [self select:@"folder" args:args];
}

- (id)pickFile:(id)args
{
  return [self select:@"file" args:args];
}

- (id)pickFiles:(id)args
{
  return [self select:@"files" args:args];
}

- (id)openDocument:(id)args
{
  return [self select:@"document" args:args];
}

- (id)openDocuments:(id)args
{
  return [self select:@"documents" args:args];
}

- (id)saveFile:(id)args
{
  return [self select:TFPPanelSave args:args];
}

@end
